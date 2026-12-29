interface IconProps {
	size?: number;
	class?: string;
}

function Svg({ size = 16, class: cls = '', children }: IconProps & { children: unknown }) {
	return (
		<svg
			xmlns="http://www.w3.org/2000/svg"
			width={size}
			height={size}
			viewBox="0 0 24 24"
			fill="none"
			stroke="currentColor"
			stroke-width="2"
			stroke-linecap="round"
			stroke-linejoin="round"
			class={`icon ${cls}`.trim()}
			aria-hidden="true"
		>
			{children}
		</svg>
	);
}

export function IconSun(props: IconProps) {
	return (
		<Svg {...props}>
			<path d="M12 12m-4 0a4 4 0 1 0 8 0a4 4 0 1 0 -8 0" />
			<path d="M3 12h1m8 -9v1m8 8h1m-9 8v1m-6.4 -15.4l.7 .7m12.1 -.7l-.7 .7m0 11.4l.7 .7m-12.1 -.7l-.7 .7" />
		</Svg>
	);
}

export function IconMoon(props: IconProps) {
	return (
		<Svg {...props}>
			<path d="M12 3c.132 0 .263 0 .393 0a7.5 7.5 0 0 0 7.92 12.446a9 9 0 1 1 -8.313 -12.454z" />
		</Svg>
	);
}

export function IconPlus(props: IconProps) {
	return (
		<Svg {...props}>
			<path d="M12 5l0 14" />
			<path d="M5 12l14 0" />
		</Svg>
	);
}

export function IconX(props: IconProps) {
	return (
		<Svg {...props}>
			<path d="M18 6l-12 12" />
			<path d="M6 6l12 12" />
		</Svg>
	);
}

export function IconPencil(props: IconProps) {
	return (
		<Svg {...props}>
			<path d="M4 20h4l10.5 -10.5a2.828 2.828 0 1 0 -4 -4l-10.5 10.5v4" />
			<path d="M13.5 6.5l4 4" />
		</Svg>
	);
}

export function IconTrash(props: IconProps) {
	return (
		<Svg {...props}>
			<path d="M4 7l16 0" />
			<path d="M10 11l0 6" />
			<path d="M14 11l0 6" />
			<path d="M5 7l1 12a2 2 0 0 0 2 2h8a2 2 0 0 0 2 -2l1 -12" />
			<path d="M9 7v-3a1 1 0 0 1 1 -1h4a1 1 0 0 1 1 1v3" />
		</Svg>
	);
}

export function IconGripVertical(props: IconProps) {
	return (
		<Svg {...props}>
			<path d="M9 5m-1 0a1 1 0 1 0 2 0a1 1 0 1 0 -2 0" />
			<path d="M9 12m-1 0a1 1 0 1 0 2 0a1 1 0 1 0 -2 0" />
			<path d="M9 19m-1 0a1 1 0 1 0 2 0a1 1 0 1 0 -2 0" />
			<path d="M15 5m-1 0a1 1 0 1 0 2 0a1 1 0 1 0 -2 0" />
			<path d="M15 12m-1 0a1 1 0 1 0 2 0a1 1 0 1 0 -2 0" />
			<path d="M15 19m-1 0a1 1 0 1 0 2 0a1 1 0 1 0 -2 0" />
		</Svg>
	);
}

export function IconSortAZ(props: IconProps) {
	return (
		<Svg {...props}>
			<path d="M15 10v-5c0 -1.38 .62 -2 2 -2s2 .62 2 2v5m0 -3h-4" />
			<path d="M19 21h-4l4 -7h-4" />
			<path d="M4 15l3 3l3 -3" />
			<path d="M7 6v12" />
		</Svg>
	);
}

export function IconUpload(props: IconProps) {
	return (
		<Svg {...props}>
			<path d="M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2 -2v-2" />
			<path d="M7 9l5 -5l5 5" />
			<path d="M12 4l0 12" />
		</Svg>
	);
}

export function IconGlobe(props: IconProps) {
	return (
		<Svg {...props}>
			<path d="M3 12a9 9 0 1 0 18 0a9 9 0 0 0 -18 0" />
			<path d="M3.6 9h16.8" />
			<path d="M3.6 15h16.8" />
			<path d="M11.5 3a17 17 0 0 0 0 18" />
			<path d="M12.5 3a17 17 0 0 1 0 18" />
		</Svg>
	);
}

export function IconKey(props: IconProps) {
	return (
		<Svg {...props}>
			<path d="M16.555 3.843l3.602 3.602a2.877 2.877 0 0 1 0 4.069l-2.643 2.643a2.877 2.877 0 0 1 -4.069 0l-.301 -.301l-6.558 6.558a2 2 0 0 1 -1.239 .578l-.175 .008h-1.172a1 1 0 0 1 -.993 -.883l-.007 -.117v-1.172a2 2 0 0 1 .467 -1.284l.119 -.13l.414 -.414h2v-2h2v-2l2.144 -2.144l-.301 -.301a2.877 2.877 0 0 1 0 -4.069l2.643 -2.643a2.877 2.877 0 0 1 4.069 0z" />
			<path d="M15 9h.01" />
		</Svg>
	);
}

export function IconList(props: IconProps) {
	return (
		<Svg {...props}>
			<path d="M9 6l11 0" />
			<path d="M9 12l11 0" />
			<path d="M9 18l11 0" />
			<path d="M5 6l0 .01" />
			<path d="M5 12l0 .01" />
			<path d="M5 18l0 .01" />
		</Svg>
	);
}

export function IconCopy(props: IconProps) {
	return (
		<Svg {...props}>
			<path d="M7 7m0 2.667a2.667 2.667 0 0 1 2.667 -2.667h8.666a2.667 2.667 0 0 1 2.667 2.667v8.666a2.667 2.667 0 0 1 -2.667 2.667h-8.666a2.667 2.667 0 0 1 -2.667 -2.667z" />
			<path d="M4.012 16.737a2.005 2.005 0 0 1 -1.012 -1.737v-10c0 -1.1 .9 -2 2 -2h10c.75 0 1.158 .385 1.5 1" />
		</Svg>
	);
}

export function IconLogout(props: IconProps) {
	return (
		<Svg {...props}>
			<path d="M14 8v-2a2 2 0 0 0 -2 -2h-7a2 2 0 0 0 -2 2v12a2 2 0 0 0 2 2h7a2 2 0 0 0 2 -2v-2" />
			<path d="M9 12h12l-3 -3" />
			<path d="M18 15l3 -3" />
		</Svg>
	);
}
