import { createClient } from "@supabase/supabase-js";

function getStorageClient() {
  const supabaseUrl =
    process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !serviceRoleKey) {
    throw new Error("STORAGE_CONFIG_MISSING");
  }

  return createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false },
  });
}

export async function signUpload(key: string) {
  const supabase = getStorageClient();
  const { data, error } = await supabase.storage
    .from("media")
    .createSignedUploadUrl(key);

  if (error) throw new Error(`STORAGE_PROVIDER: ${error.message}`);

  const { data: pub } = supabase.storage.from("media").getPublicUrl(key);

  return { path: data.path, token: data.token, publicUrl: pub.publicUrl };
}

export async function uploadFile(buffer: Buffer, key: string, contentType: string) {
  const supabase = getStorageClient();
  const { error } = await supabase.storage
    .from("media")
    .upload(key, buffer, {
      contentType,
      upsert: true,
    });

  if (error) throw error;

  const { data: pub } = supabase.storage.from("media").getPublicUrl(key);
  return { path: key, publicUrl: pub.publicUrl };
}
