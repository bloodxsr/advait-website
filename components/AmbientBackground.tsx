"use client";

import styles from "./AmbientBackground.module.css";

export function AmbientBackground() {
  return (
    <div className={styles.container} aria-hidden="true">
      {/* Deep Obsidian Canvas Base */}
      <div className={styles.baseCanvas} />

      {/* Subtle Top Ambient Spotlight (Monochrome / Celestial) */}
      <div className={styles.topSpotlight} />

      {/* Subtle Horizon Line Beam */}
      <div className={styles.horizonBeam} />

      {/* Precision Technical Grid Layer with Radial Mask */}
      <div className={styles.gridMask}>
        <div className={styles.gridPattern} />
      </div>

      {/* Crisp Stardust Matrix */}
      <div className={styles.starsPattern} />

      {/* Deep Perimeter Vignette */}
      <div className={styles.vignette} />
    </div>
  );
}
