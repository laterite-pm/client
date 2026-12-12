import { useTheme } from "@/context/theme";
import { OrganisationBranding } from "@/lib/common/server/entity-types";
import { useAuth } from "@auth";
import { fetchSingle } from "@fetch";
import { useQuery } from "@tanstack/react-query";
import { apiHost } from "@/lib/common/api-host";

interface LogoProps {
	forceVariant?: "light" | "dark";
}

export const Logo: React.FC<LogoProps> = ({ forceVariant }) => {
	const auth = useAuth();
	const { themeType } = useTheme();
	const variant = forceVariant ?? themeType;
	const { data: organisation } = useQuery({
		queryKey: ["organisation"],
		queryFn: () => fetchSingle<OrganisationBranding>({ method: "GET", url: "/public/organisation" }, auth)
	});

	const logoImage = variant === "dark" && organisation?.logo_dark ? "logo-dark" : "logo";
	const logo = logoImage === "logo-dark" ? organisation?.logo_dark : organisation?.logo;
	const logoReady = !!logo && Object.keys(logo.urls).length > 0;

	if (logoReady)
		return (
			<img src={`${apiHost}/api/public/organisation/${logoImage}?variant=lg&v=${logo.file_id}`} alt={organisation?.name ?? ""} className="w-40 object-contain object-left" />
		);

	return (
		<img src={variant === "dark" ? "/laterite-wordmark-colored-dark.svg" : "/laterite-wordmark-colored-light.svg"} alt="Laterite" className="w-40 object-contain object-left" />
	);
};
