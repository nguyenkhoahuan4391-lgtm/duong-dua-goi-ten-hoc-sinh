import React from 'react';

interface BrandLogoProps {
  size?: 'sm' | 'md' | 'lg';
  showSubtitle?: boolean;
}

export const FAVICON_DATA_URI =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Cdefs%3E%3ClinearGradient id='bg' x1='0' y1='0' x2='1' y2='1'%3E%3Cstop offset='0%25' stop-color='%23EF4444'/%3E%3Cstop offset='100%25' stop-color='%23EA580C'/%3E%3C/linearGradient%3E%3C/defs%3E%3Crect width='64' height='64' rx='16' fill='url(%23bg)'/%3E%3Ccircle cx='32' cy='32' r='25' fill='%23FEF3C7' opacity='0.2'/%3E%3Cpath d='M19 52 C17 41 21 35 24 34 L40 34 C43 35 47 41 45 52 Z' fill='%23D97706' stroke='%2378350F' stroke-width='2.5'/%3E%3Cellipse cx='32' cy='34' rx='10' ry='3.5' fill='%23FBBF24' stroke='%2378350F' stroke-width='2'/%3E%3Crect x='24' y='23' width='16' height='11' rx='4' fill='%23FFFFFF' stroke='%23334155' stroke-width='2'/%3E%3Cpath d='M25 24 L39 24 L34 31 L30 31 Z' fill='%23DC2626'/%3E%3Ccircle cx='32' cy='16' r='8.5' fill='%23FED7AA' stroke='%237C2D12' stroke-width='2'/%3E%3Cpath d='M23.5 15 A8.5 8.5 0 0 1 40.5 15 Z' fill='%231E293B'/%3E%3Ccircle cx='29.2' cy='16.5' r='1.3' fill='%230F172A'/%3E%3Ccircle cx='34.8' cy='16.5' r='1.3' fill='%230F172A'/%3E%3C/svg%3E";

export const BrandLogo: React.FC<BrandLogoProps> = ({ size = 'md', showSubtitle = true }) => {
  const iconDimensions =
    size === 'lg' ? 'w-14 h-14' : size === 'sm' ? 'w-9 h-9' : 'w-11 h-11';
  const titleClass =
    size === 'lg'
      ? 'text-xl sm:text-2xl'
      : size === 'sm'
      ? 'text-sm sm:text-base'
      : 'text-base sm:text-lg';

  return (
    <div className="inline-flex items-center gap-2.5 select-none">
      <div className={`${iconDimensions} relative shrink-0 drop-shadow-md`}>
        <svg
          viewBox="0 0 72 72"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className="w-full h-full"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id="crestBg" x1="6" y1="6" x2="66" y2="66" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#FACC15" />
              <stop offset="50%" stopColor="#F97316" />
              <stop offset="100%" stopColor="#DC2626" />
            </linearGradient>
            <linearGradient id="sackFill" x1="20" y1="36" x2="52" y2="62" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#F59E0B" />
              <stop offset="100%" stopColor="#B45309" />
            </linearGradient>
          </defs>
          <rect x="4" y="4" width="64" height="64" rx="18" fill="url(#crestBg)" stroke="#FFFFFF" strokeWidth="3" />
          <circle cx="36" cy="36" r="24" fill="#FFFBEB" fillOpacity="0.24" />
          <g transform="translate(46, 46) rotate(-14)">
            <rect x="0" y="0" width="6" height="6" fill="#FFFFFF" />
            <rect x="6" y="0" width="6" height="6" fill="#0F172A" />
            <rect x="0" y="6" width="6" height="6" fill="#0F172A" />
            <rect x="6" y="6" width="6" height="6" fill="#FFFFFF" />
          </g>
          <path d="M13 44 C11 38, 13 31, 17 28" stroke="#FEF08A" strokeWidth="2.5" strokeLinecap="round" />
          <path d="M57 38 C59 33, 57 27, 54 24" stroke="#FEF08A" strokeWidth="2.5" strokeLinecap="round" />
          <path
            d="M22 59 C19 48, 23 40, 27 38 L45 38 C49 40, 53 48, 50 59 C44 62, 28 62, 22 59 Z"
            fill="url(#sackFill)"
            stroke="#78350F"
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
          <ellipse cx="36" cy="38" rx="10.5" ry="3.5" fill="#FDE047" stroke="#78350F" strokeWidth="2" />
          <path d="M31 49 L41 49 M34 45 L34 53 M38 45 L38 53" stroke="#78350F" strokeWidth="1.6" strokeLinecap="round" opacity="0.6" />
          <rect x="27.5" y="26.5" width="17" height="12" rx="4" fill="#FFFFFF" stroke="#334155" strokeWidth="2" />
          <path d="M21 29 L29 27.5 L26 33.5 Z" fill="#DC2626" />
          <path d="M28.5 27 L43.5 27 L38 34.5 L34 34.5 Z" fill="#DC2626" />
          <circle cx="25.5" cy="29" r="3" fill="#FED7AA" stroke="#7C2D12" strokeWidth="1.6" />
          <circle cx="46.5" cy="29" r="3" fill="#FED7AA" stroke="#7C2D12" strokeWidth="1.6" />
          <circle cx="36" cy="18.5" r="9.2" fill="#FED7AA" stroke="#7C2D12" strokeWidth="2" />
          <path d="M26.8 18 C27 11.5, 45 11.5, 45.2 18 C42 15.2, 30 15.2, 26.8 18 Z" fill="#1E293B" />
          <circle cx="36" cy="11.5" r="2.2" fill="#1E293B" />
          <circle cx="32.8" cy="19" r="1.4" fill="#0F172A" />
          <circle cx="39.2" cy="19" r="1.4" fill="#0F172A" />
          <circle cx="30.5" cy="21" r="1.6" fill="#FB7185" fillOpacity="0.55" />
          <circle cx="41.5" cy="21" r="1.6" fill="#FB7185" fillOpacity="0.55" />
          <path d="M33.8 22 C35 23.6, 37 23.6, 38.2 22" stroke="#7C2D12" strokeWidth="1.6" strokeLinecap="round" />
          <path d="M55 13 L56.4 16.2 L59.6 17.6 L56.4 19 L55 22.2 L53.6 19 L50.4 17.6 L53.6 16.2 Z" fill="#FEF08A" />
        </svg>
      </div>

      <div className="min-w-0 leading-none">
        <div className={`${titleClass} font-extrabold tracking-tight text-slate-900 truncate`}>
          Đường Đua Gọi Tên
        </div>
        {showSubtitle && (
          <div className="text-[11px] font-medium text-slate-500 mt-1 truncate">
            Nhảy bao bố lớp học
          </div>
        )}
      </div>
    </div>
  );
};
