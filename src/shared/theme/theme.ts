import { createTheme, type MantineColorsTuple } from "@mantine/core";

// Institutional palette: navy #0B3D91, blue #1E6FD9, green #00B388
const ethos: MantineColorsTuple = [
  "#e8f1fd",
  "#d0e2fa",
  "#a3c5f4",
  "#72a6ee",
  "#4a8be8",
  "#2f7ae3",
  "#1E6FD9",
  "#165dbc",
  "#0f4fa3",
  "#0B3D91",
];
const ethosGreen: MantineColorsTuple = [
  "#e0f8f1",
  "#c2f0e2",
  "#85e1c6",
  "#47d2a9",
  "#1bc595",
  "#00B388",
  "#00a37c",
  "#008566",
  "#006b52",
  "#00523f",
];

export const theme = createTheme({
  primaryColor: "ethos",
  primaryShade: 6,
  colors: { ethos, ethosGreen },
  fontFamily: "'IBM Plex Sans', system-ui, sans-serif",
  headings: { fontFamily: "'IBM Plex Sans', system-ui, sans-serif", fontWeight: "700" },
  defaultRadius: "md",
  radius: { md: "12px", lg: "16px" },
  components: {
    Card: { defaultProps: { withBorder: true, radius: "lg", padding: "lg", shadow: "xs" } },
    Paper: { defaultProps: { radius: "lg" } },
    Badge: { defaultProps: { radius: "sm", variant: "light" } },
    Button: { defaultProps: { radius: "md" } },
    Table: { defaultProps: { verticalSpacing: "sm", highlightOnHover: true } },
  },
});

export const CHART_COLORS = {
  primary: "#1E6FD9",
  navy: "#0B3D91",
  green: "#00B388",
  grid: "#E2E8F0",
};
