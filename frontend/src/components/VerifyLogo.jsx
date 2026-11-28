/**
 * Custom Verify-ID brand mark:
 * Neobrutal cryptographic shield + biometric identity ring + verified checkmark.
 */
export function VerifyLogo({ size = 36 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      {/* Neobrutal offset shadow */}
      <path
        d="M26 7L42 13V24.5C42 34.4 35.1 42.1 26 45C16.9 42.1 10 34.4 10 24.5V13L26 7Z"
        fill="#000000"
      />
      {/* Main shield body */}
      <path
        d="M23 4L39 10V21.5C39 31.4 32.1 39.1 23 42C13.9 39.1 7 31.4 7 21.5V10L23 4Z"
        fill="#29B6AF"
        stroke="#000000"
        strokeWidth="2.6"
        strokeLinejoin="round"
      />
      {/* Purple identity facet */}
      <path
        d="M23 4L39 10V21.5C39 31.4 32.1 39.1 23 42V4Z"
        fill="#8A4FFF"
        stroke="#000000"
        strokeWidth="2.6"
        strokeLinejoin="round"
      />
      {/* Biometric inner badge */}
      <circle
        cx="23"
        cy="22"
        r="9.5"
        fill="#FFFFFF"
        stroke="#000000"
        strokeWidth="2.4"
      />
      {/* Verified checkmark */}
      <path
        d="M18.5 22.2L21.7 25.4L28.2 18.6"
        stroke="#000000"
        strokeWidth="2.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
