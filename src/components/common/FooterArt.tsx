import React from 'react';

/**
 * Illustrations de plats au trait (bol de nouilles, bao, bouchon, wok, crevette, piment, thé, anis étoilé),
 * répétées en motif discret dans le fond du pied de page — même motif que le thème WordPress.
 * Désactivable : Administration → Réglages → Identité (home.footerArt).
 */
export const FooterArt: React.FC = () => (
  <div className="footer-art" aria-hidden="true">
    <svg width="100%" height="100%" focusable="false">
      <defs>
        <pattern id="mimi-footer-art" width="440" height="440" patternUnits="userSpaceOnUse">
          <g fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
            <path vectorEffect="non-scaling-stroke" transform="translate(20 26) rotate(-10 37.2 37.2) scale(3.1)" d="M3 12h18a9 8 0 0 1-18 0Z M8 20.5h8 M6.5 12c1-2 2.5-2 3.5 0s2.5 2 3.5 0 2.5-2 3.5 0 M13 3l8 7 M16 2l6 5" />
            <path vectorEffect="non-scaling-stroke" transform="translate(170 6) rotate(7 32.4 32.4) scale(2.7)" d="M3.5 16c0-5 3.8-9 8.5-9s8.5 4 8.5 9Z M12 7v3.5 M8.5 8.5l1.6 2.8 M15.5 8.5l-1.6 2.8 M2 19h20" />
            <path vectorEffect="non-scaling-stroke" transform="translate(318 58) rotate(-6 31.2 31.2) scale(2.6)" d="M6.5 10h11l-1.6 10H8.1Z M6.5 10c.9-2.2 2-.2 2.8-2.1.8 1.9 1.9-.1 2.7-2.1.8 2 1.9 0 2.7 2.1.8-1.9 1.9.1 2.8 2.1 M10 14.5h4 M9 5c0-1.3 1-1.3 1-2.6 M14 5c0-1.3 1-1.3 1-2.6" />
            <path vectorEffect="non-scaling-stroke" transform="translate(104 150) rotate(28 28.8 28.8) scale(2.4)" d="M8.5 3.5c-1.2 1-1.3 2.4-.3 3.5 M8.2 7c5.2 0 8.6 4.6 9.3 13-4.5-2.2-9.6-6.4-9.3-13Z M8.2 7c-1.4.2-2.4 1-2.8 2.2" />
            <path vectorEffect="non-scaling-stroke" transform="translate(222 164) rotate(5 36 36) scale(3)" d="M2 9h18a9 6.5 0 0 1-18 0Z M20 9h3 M7.5 21.5l1-2 M11 22.5v-2.5 M14.5 21.5l-1-2 M7 6c1.5-1 3 1 4.5 0s3 1 4.5 0" />
            <path vectorEffect="non-scaling-stroke" transform="translate(380 214) rotate(14 21.6 21.6) scale(1.8)" d="M12 2.5l1.7 6 5.8-2.3-3.9 4.9 5 3.8-6.2.1L12 21l-2.4-6-6.2-.1 5-3.8-3.9-4.9 5.8 2.3Z M12 10.5v2" />
            <path vectorEffect="non-scaling-stroke" transform="translate(14 300) rotate(6 32.4 32.4) scale(2.7)" d="M4 10h13v4.5a6 6 0 0 1-6 6h-1a6 6 0 0 1-6-6Z M17 11.5h1.8a2.2 2.2 0 0 1 0 4.4H17 M8 3.5c0 1.6 1.6 1.6 1.6 3.2 M12 3.5c0 1.6 1.6 1.6 1.6 3.2 M2.5 22h17" />
            <path vectorEffect="non-scaling-stroke" transform="translate(150 316) rotate(-16 33.6 33.6) scale(2.8)" d="M5 7c6.5-2.5 13.5 1 13.5 7.5S13 21 9.5 18.5 M9.5 18.5l-3.5 2.5 M9.5 18.5l-1.4 4 M8.5 9.5l-1.2 3 M12 10l-.6 3.2 M15.2 12.2l-1.4 2.6 M5 7c-1.5-.5-2.6-2-2.5-3.6 M5 7c-1.8 0-3.4.8-4 2.4" />
            <path vectorEffect="non-scaling-stroke" transform="translate(316 340) rotate(0 28.8 28.8) scale(2.4)" d="M4 20 20 4 M7 21 21 7 M5 7.5c1-1.2 2.4-1.2 3.2-.2.4 1.2-.6 2.4-2 2.2-1-.2-1.6-1.2-1.2-2Z" />
          </g>
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill="url(#mimi-footer-art)" />
    </svg>
  </div>
);
