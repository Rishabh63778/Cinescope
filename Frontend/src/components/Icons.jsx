const iconProps = {
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.8,
    strokeLinecap: "round",
    strokeLinejoin: "round",
    "aria-hidden": "true",
    focusable: "false"
}

export function ChevronDownIcon({ className = "" }) {
    return (
        <svg {...iconProps} className={className}>
            <path d="m6 9 6 6 6-6" />
        </svg>
    )
}

export function ChevronLeftIcon({ className = "" }) {
    return (
        <svg {...iconProps} className={className}>
            <path d="m15 18-6-6 6-6" />
        </svg>
    )
}

export function ChevronRightIcon({ className = "" }) {
    return (
        <svg {...iconProps} className={className}>
            <path d="m9 18 6-6-6-6" />
        </svg>
    )
}

export function ArrowLeftIcon({ className = "" }) {
    return (
        <svg {...iconProps} className={className}>
            <path d="M19 12H5" />
            <path d="m12 19-7-7 7-7" />
        </svg>
    )
}

export function ArrowRightIcon({ className = "" }) {
    return (
        <svg {...iconProps} className={className}>
            <path d="M5 12h14" />
            <path d="m12 5 7 7-7 7" />
        </svg>
    )
}

export function UserIcon({ className = "" }) {
    return (
        <svg {...iconProps} className={className}>
            <path d="M20 21a8 8 0 0 0-16 0" />
            <circle cx="12" cy="7" r="4" />
        </svg>
    )
}

export function LogoutIcon({ className = "" }) {
    return (
        <svg {...iconProps} className={className}>
            <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
            <path d="m16 17 5-5-5-5" />
            <path d="M21 12H9" />
        </svg>
    )
}

export function CameraIcon({ className = "" }) {
    return (
        <svg {...iconProps} className={className}>
            <path d="M14.5 4h-5L8 6H5a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-3l-1.5-2Z" />
            <circle cx="12" cy="13" r="3.5" />
        </svg>
    )
}

export function MailIcon({ className = "" }) {
    return (
        <svg {...iconProps} className={className}>
            <rect x="3" y="5" width="18" height="14" rx="2" />
            <path d="m3 7 9 6 9-6" />
        </svg>
    )
}

export function CalendarIcon({ className = "" }) {
    return (
        <svg {...iconProps} className={className}>
            <rect x="3" y="4" width="18" height="17" rx="2" />
            <path d="M16 2v4M8 2v4M3 10h18" />
        </svg>
    )
}

export function SearchIcon({ className = "" }) {
    return (
        <svg {...iconProps} className={className}>
            <circle cx="11" cy="11" r="7" />
            <path d="m20 20-3.5-3.5" />
        </svg>
    )
}

export function MenuIcon({ className = "" }) {
    return (
        <svg {...iconProps} className={className}>
            <path d="M4 7h16M4 12h16M4 17h16" />
        </svg>
    )
}

export function CloseIcon({ className = "" }) {
    return (
        <svg {...iconProps} className={className}>
            <path d="m6 6 12 12M18 6 6 18" />
        </svg>
    )
}

export function PlayIcon({ className = "" }) {
    return (
        <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" focusable="false" className={className}>
            <path d="M8 5.14v13.72a1 1 0 0 0 1.53.85l10.7-6.86a1 1 0 0 0 0-1.7L9.53 4.29A1 1 0 0 0 8 5.14Z" />
        </svg>
    )
}

export function StarIcon({ className = "" }) {
    return (
        <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" focusable="false" className={className}>
            <path d="m12 2.8 2.83 5.73 6.32.92-4.58 4.46 1.08 6.29L12 17.23l-5.65 2.97 1.08-6.29-4.58-4.46 6.32-.92L12 2.8Z" />
        </svg>
    )
}

export function HeartIcon({ className = "", filled = false }) {
    return (
        <svg
            viewBox="0 0 24 24"
            fill={filled ? "currentColor" : "none"}
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
            focusable="false"
            className={className}
        >
            <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78Z" />
        </svg>
    )
}

export function FilmIcon({ className = "" }) {
    return (
        <svg {...iconProps} className={className}>
            <rect x="2.5" y="4" width="19" height="16" rx="2" />
            <path d="M7 4v16M17 4v16M2.5 9h19M2.5 15h19" />
        </svg>
    )
}

export function ExternalLinkIcon({ className = "" }) {
    return (
        <svg {...iconProps} className={className}>
            <path d="M14 3h7v7" />
            <path d="m10 14 11-11" />
            <path d="M21 14v5a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5" />
        </svg>
    )
}

export function ClockIcon({ className = "" }) {
    return (
        <svg {...iconProps} className={className}>
            <circle cx="12" cy="12" r="9" />
            <path d="M12 7v5l3 2" />
        </svg>
    )
}

export function GlobeIcon({ className = "" }) {
    return (
        <svg {...iconProps} className={className}>
            <circle cx="12" cy="12" r="9" />
            <path d="M3 12h18" />
            <path d="M12 3a15 15 0 0 1 0 18 15 15 0 0 1 0-18Z" />
        </svg>
    )
}

export function BuildingIcon({ className = "" }) {
    return (
        <svg {...iconProps} className={className}>
            <path d="M4 21V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v16" />
            <path d="M16 9h2a2 2 0 0 1 2 2v10" />
            <path d="M8 7h4M8 11h4M8 15h4M2 21h20" />
        </svg>
    )
}

export function SparkleIcon({ className = "" }) {
    return (
        <svg {...iconProps} className={className}>
            <path d="m12 3 1.7 4.8L18.5 9.5l-4.8 1.7L12 16l-1.7-4.8L5.5 9.5l4.8-1.7L12 3Z" />
            <path d="m19 15 .8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8L19 15Z" />
        </svg>
    )
}

export function TvIcon({ className = "" }) {
    return (
        <svg {...iconProps} className={className}>
            <rect x="2.5" y="7" width="19" height="13" rx="2" />
            <path d="m8 2.5 4 4.5 4-4.5" />
        </svg>
    )
}

export function LockIcon({ className = "" }) {
    return (
        <svg {...iconProps} className={className}>
            <rect x="4" y="10.5" width="16" height="10.5" rx="2" />
            <path d="M8 10.5V7a4 4 0 0 1 8 0v3.5" />
        </svg>
    )
}

export function EyeIcon({ className = "" }) {
    return (
        <svg {...iconProps} className={className}>
            <path d="M2.5 12s3.4-7 9.5-7 9.5 7 9.5 7-3.4 7-9.5 7-9.5-7-9.5-7Z" />
            <circle cx="12" cy="12" r="3" />
        </svg>
    )
}

export function EyeOffIcon({ className = "" }) {
    return (
        <svg {...iconProps} className={className}>
            <path d="M9.9 4.5A10.6 10.6 0 0 1 12 4.3c6.1 0 9.5 7 9.5 7a17.8 17.8 0 0 1-2.3 3.4" />
            <path d="M6.4 6.4A17.8 17.8 0 0 0 2.5 11.3s3.4 7 9.5 7a10.5 10.5 0 0 0 5.1-1.3" />
            <path d="m2.5 2.5 19 19" />
            <path d="M9.9 9.9a3 3 0 0 0 4.2 4.2" />
        </svg>
    )
}

export function CheckIcon({ className = "" }) {
    return (
        <svg {...iconProps} className={className}>
            <path d="m4.5 12.5 5 5L20 6.5" />
        </svg>
    )
}

export function InfoIcon({ className = "" }) {
    return (
        <svg {...iconProps} className={className}>
            <circle cx="12" cy="12" r="9" />
            <path d="M12 11v5.5M12 7.5v.5" />
        </svg>
    )
}

export function TicketIcon({ className = "" }) {
    return (
        <svg {...iconProps} className={className}>
            <path d="M3 9V7a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v2a3 3 0 0 0 0 6v2a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-2a3 3 0 0 0 0-6Z" />
            <path d="M13 5v2M13 11v2M13 17v2" />
        </svg>
    )
}

export function BookOpenIcon({ className = "" }) {
    return (
        <svg {...iconProps} className={className}>
            <path d="M12 6.5C10.4 5.2 8.4 4.5 6 4.5H3v14h3c2.4 0 4.4.7 6 2 1.6-1.3 3.6-2 6-2h3v-14h-3c-2.4 0-4.4.7-6 2Z" />
            <path d="M12 6.5v14" />
        </svg>
    )
}

export function PencilIcon({ className = "" }) {
    return (
        <svg {...iconProps} className={className}>
            <path d="M12 20h9" />
            <path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L8 18l-4 1 1-4Z" />
        </svg>
    )
}

export function TrashIcon({ className = "" }) {
    return (
        <svg {...iconProps} className={className}>
            <path d="M3 6h18" />
            <path d="M8 6V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2" />
            <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
            <path d="M10 11v6M14 11v6" />
        </svg>
    )
}

export function BarChartIcon({ className = "" }) {
    return (
        <svg {...iconProps} className={className}>
            <path d="M4 20V10M10 20V4M16 20v-7M22 20H2" />
        </svg>
    )
}

export function RewatchIcon({ className = "" }) {
    return (
        <svg {...iconProps} className={className}>
            <path d="M3 12a9 9 0 0 1 15.5-6.2L21 8" />
            <path d="M21 3v5h-5" />
            <path d="M21 12a9 9 0 0 1-15.5 6.2L3 16" />
            <path d="M3 21v-5h5" />
        </svg>
    )
}
