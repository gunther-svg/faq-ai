export function FaqAiMark({ className = "h-7 w-7" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <rect width="32" height="32" rx="9" fill="url(#faqai-grad)" />
      <rect
        x="7"
        y="7.5"
        width="13"
        height="15.5"
        rx="2.5"
        fill="white"
        fillOpacity="0.96"
      />
      <rect x="10" y="11" width="7" height="1.8" rx="0.9" fill="#3730A3" />
      <rect x="10" y="14.6" width="5" height="1.8" rx="0.9" fill="#6366F1" fillOpacity="0.7" />
      <rect x="10" y="18.2" width="6.2" height="1.8" rx="0.9" fill="#6366F1" fillOpacity="0.45" />
      <path
        d="M21.5 13.5C23.9853 13.5 26 15.3249 26 17.5758C26 18.6788 25.5159 19.6793 24.7302 20.4136L25.4 23L22.6285 21.5299C22.2633 21.6095 21.8861 21.6515 21.5 21.6515C19.0147 21.6515 17 19.8266 17 17.5758C17 15.3249 19.0147 13.5 21.5 13.5Z"
        fill="#10B981"
      />
      <circle cx="21.5" cy="17.55" r="1.45" fill="white" />
      <defs>
        <linearGradient
          id="faqai-grad"
          x1="0"
          y1="0"
          x2="32"
          y2="32"
          gradientUnits="userSpaceOnUse"
        >
          <stop stopColor="#4F46E5" />
          <stop offset="1" stopColor="#1E1B4B" />
        </linearGradient>
      </defs>
    </svg>
  );
}
