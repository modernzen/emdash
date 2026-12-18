import { useLingui } from "@lingui/react/macro";

import { useAdminBranding } from "../lib/admin-branding-context.js";

/** Quiet link to the agency that runs this admin, for the sidebar and sign-in screen. */
export function SupportLink({ className }: { className?: string }) {
	const { t } = useLingui();
	const { supportLabel, supportUrl } = useAdminBranding();
	return (
		<a
			href={supportUrl}
			target="_blank"
			rel="noreferrer"
			className={className}
			data-testid="admin-support-link"
		>
			{t`Need help? Contact ${supportLabel}`}
		</a>
	);
}
