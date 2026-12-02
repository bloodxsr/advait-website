import styles from "./loading.module.css";

export default function Loading() {
  return (
    <div className={styles.overlay} role="status" aria-label="Loading Advait Route">
      <div className={styles.card}>
        <div className={styles.topRow}>
          <span className={styles.indexTag}>Loading page</span>
        </div>

        <div className={styles.brandRow}>
          <div className={styles.brandTitle}>ADVAIT®</div>
        </div>

        {/* Animated Sweep Track */}
        <div className={styles.progressTrack}>
          <div className={styles.progressBar} />
        </div>

        {/* Telemetry Logs */}
        <div className={styles.telemetryList}>
          <div className={styles.logLine}>
            <span className={styles.dotPulse} />
            <span>Loading projects and resources...</span>
          </div>
          <div className={styles.logLine}>
            <span className={styles.dotPulse} />
            <span>Getting the page ready...</span>
          </div>
        </div>

        <div className={styles.footerNote}>
          <span>ADVAIT</span>
        </div>
      </div>
    </div>
  );
}

