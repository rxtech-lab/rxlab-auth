"use client";
import { useMemo, useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import Link from "next/link";
import { useTheme } from "next-themes";
import {
  AppBar,
  Box,
  Button,
  Container,
  Drawer,
  IconButton,
  List,
  ListItemButton,
  ListItemIcon,
  ThemeProvider,
  Toolbar,
  Typography,
  createTheme,
} from "@mui/material";
import {
  ShieldCheck,
  LayoutDashboard,
  Blocks,
  Users,
  KeyRound,
  Settings,
  LogOut,
  Menu,
} from "lucide-react";
import { ThemeToggle } from "@/components/theme-toggle";

const root = "/admin/dashboard";
const entries = [
  ["", "Overview", LayoutDashboard],
  ["/clients", "OAuth Clients", Blocks],
  ["/users", "Users", Users],
  ["/passkeys", "Passkeys", KeyRound],
  ["/settings", "Settings", Settings],
] as const;

export function AdminShell({
  children,
  logout,
}: {
  children: ReactNode;
  logout: () => Promise<void>;
}) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const { resolvedTheme } = useTheme();
  const dark = resolvedTheme === "dark";
  const primary = dark ? "#83d6ac" : "#12613f";
  const theme = useMemo(
    () =>
      createTheme({
        palette: {
          mode: dark ? "dark" : "light",
          primary: {
            main: primary,
            contrastText: dark ? "#10251c" : "#ffffff",
          },
          action: { selectedOpacity: dark ? 0.18 : 0.1 },
          ...(!dark && {
            background: { default: "#f6f7f7" },
            text: { primary: "#1c2521", secondary: "#505d57" },
            divider: "#dfe4e1",
          }),
        },
        shape: { borderRadius: 12 },
        typography: {
          fontFamily: "var(--font-sans, Arial), sans-serif",
          button: { textTransform: "none", fontWeight: 600 },
          h6: { fontWeight: 650, fontSize: "1.1rem" },
        },
        components: {
          MuiButtonBase: {
            styleOverrides: {
              root: {
                "&.Mui-focusVisible": {
                  outline: `2px solid ${primary}`,
                  outlineOffset: 2,
                },
              },
            },
          },
          MuiAutocomplete: {
            styleOverrides: {
              tag: {
                "& .MuiChip-deleteIcon": {
                  color: dark ? "#b8c7bf" : "#505d57",
                },
              },
              option: {
                "&.Mui-focusVisible": {
                  outline: `2px solid ${primary}`,
                  outlineOffset: -2,
                },
              },
            },
          },
          MuiButton: {
            defaultProps: { disableElevation: true, variant: "contained" },
            styleOverrides: { root: { borderRadius: 9, gap: 6 } },
          },
          MuiTextField: { defaultProps: { size: "small", fullWidth: true } },
          MuiCard: { defaultProps: { variant: "outlined" } },
        },
      }),
    [dark, primary],
  );
  const nav = (
    <Box component="nav" aria-label="Administration" sx={{ width: 224, p: 2 }}>
      <Typography
        variant="overline"
        color="text.secondary"
        sx={{ px: 2, letterSpacing: 1.6 }}
      >
        Workspace
      </Typography>
      <List>
        {entries.map(([path, label, Icon]) => {
          const active =
            pathname === root + path ||
            (!!path && pathname.startsWith(root + path + "/"));
          return (
            <ListItemButton
              key={path}
              component={Link}
              href={root + path}
              onClick={() => setOpen(false)}
              selected={active}
              aria-current={active ? "page" : undefined}
              sx={{
                borderRadius: 1,
                mb: 0.7,
                py: 1.4,
                fontSize: 14,
                fontWeight: active ? 650 : 500,
                color: active ? "primary.main" : "text.secondary",
              }}
            >
              <ListItemIcon sx={{ minWidth: 34, color: "inherit" }}>
                <Icon size={19} />
              </ListItemIcon>
              {label}
            </ListItemButton>
          );
        })}
      </List>
    </Box>
  );
  return (
    <ThemeProvider theme={theme}>
      <Box
        sx={{
          bgcolor: "background.default",
          color: "text.primary",
          minHeight: "100dvh",
          "& [data-slot=card]": {
            boxShadow: "none",
            border: "1px solid",
            borderColor: "divider",
            borderRadius: 1,
          },
          "--primary": primary,
          "--primary-foreground": theme.palette.primary.contrastText,
          "--ring": primary,
          "--muted-foreground": theme.palette.text.secondary,
          accentColor: primary,
        }}
      >
        <AppBar
          position="sticky"
          color="inherit"
          elevation={0}
          sx={{
            borderBottom: 1,
            borderColor: "divider",
            bgcolor: "background.paper",
          }}
        >
          <Toolbar sx={{ gap: 1.5 }}>
            <IconButton
              aria-label="Open navigation"
              sx={{ display: { md: "none" } }}
              onClick={() => setOpen(true)}
            >
              <Menu />
            </IconButton>
            <Box
              sx={{
                p: 1,
                bgcolor: "primary.main",
                color: "primary.contrastText",
                borderRadius: 1,
              }}
            >
              <ShieldCheck size={22} />
            </Box>
            <Typography variant="h6" sx={{ flexGrow: 1 }}>
              RxLab{" "}
              <Box
                component="span"
                sx={{ color: "text.secondary", fontWeight: 400 }}
              >
                Admin
              </Box>
            </Typography>
            <ThemeToggle />
            <form action={logout}>
              <Button
                variant="text"
                color="inherit"
                type="submit"
                aria-label="Sign out"
              >
                <LogOut size={17} />
                <span className="hidden sm:inline">Sign out</span>
              </Button>
            </form>
          </Toolbar>
        </AppBar>
        <Box sx={{ display: "flex" }}>
          <Box
            sx={{
              display: { xs: "none", md: "block" },
              pt: 2,
              bgcolor: "background.paper",
              borderRight: 1,
              borderColor: "divider",
              minHeight: "calc(100dvh - 65px)",
            }}
          >
            {nav}
          </Box>
          <Drawer open={open} onClose={() => setOpen(false)}>
            {nav}
          </Drawer>
          <Container
            component="main"
            maxWidth="lg"
            sx={{ minWidth: 0, py: { xs: 3, md: 5 }, px: { md: 5 } }}
          >
            {children}
          </Container>
        </Box>
      </Box>
    </ThemeProvider>
  );
}
