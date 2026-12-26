import packageJson from "../../package.json";

const currentYear = new Date().getFullYear();

export const APP_CONFIG = {
  name: "HR SaaS UK",
  version: packageJson.version,
  copyright: `© ${currentYear}, HR SaaS UK.`,
  meta: {
    title: "HR SaaS UK - Workforce Management",
    description:
      "A UK-focused people and workforce management platform for employees, payroll operations, attendance and HR compliance.",
  },
};
