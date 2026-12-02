import MessagesClient from "./messages-client";

export default async function MessagesPage({
  searchParams,
}: {
  searchParams: Promise<{ with?: string | string[] }>;
}) {
  const params = await searchParams;
  const recipient = Array.isArray(params.with) ? params.with[0] : params.with;

  return <MessagesClient initialRecipientId={recipient || ""} />;
}
