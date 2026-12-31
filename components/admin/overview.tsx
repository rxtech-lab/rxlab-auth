"use client";
import Link from "next/link";
import { Box, Card, Typography, ListItemButton, Avatar } from "@mui/material";
import {
  Blocks,
  Users,
  KeyRound,
  Plus,
  ArrowRight,
  SlidersHorizontal,
  UserRoundCog,
} from "lucide-react";
import { PageHeader } from "@/components/dashboard/page-header";

export function Overview({
  clients,
  users,
  consents,
}: {
  clients: number;
  users: number;
  consents: number;
}) {
  const stats = [
    ["OAuth Clients", clients, Blocks],
    ["Users", users, Users],
    ["Active Consents", consents, KeyRound],
  ] as const;
  const links = [
    [
      "Create OAuth Client",
      "Register an application and configure redirect URIs.",
      "clients/new",
      Plus,
    ],
    [
      "Manage users",
      "Review sign-ins, assign roles and grant API access.",
      "users",
      UserRoundCog,
    ],
    [
      "Sign-in settings",
      "Configure registration and authentication methods.",
      "settings",
      SlidersHorizontal,
    ],
  ] as const;
  return (
    <Box sx={{ display: "grid", gap: 3 }}>
      <PageHeader
        title="Dashboard"
        description="Overview of your OAuth server"
      />
      <Box
        sx={{
          display: "grid",
          gridTemplateColumns: { sm: "repeat(3, 1fr)" },
          gap: 2,
        }}
      >
        {stats.map(([label, count, Icon]) => (
          <Card key={label} sx={{ p: 3, position: "relative" }}>
            <Avatar
              variant="rounded"
              sx={{
                position: "absolute",
                right: 18,
                top: 18,
                color: "primary.main",
                bgcolor: "background.default",
              }}
            >
              <Icon size={21} />
            </Avatar>
            <Typography
              variant="body2"
              color="text.secondary"
              sx={{ pr: 4, fontWeight: 550 }}
            >
              {label}
            </Typography>
            <Typography
              sx={{ fontWeight: 650, mt: 2, fontSize: 36, letterSpacing: -1 }}
            >
              {count.toLocaleString("en-US")}
            </Typography>
          </Card>
        ))}
      </Box>
      <Card>
        <Typography variant="h6" sx={{ px: 3, py: 2 }}>
          Quick Actions
        </Typography>
        {links.map(([title, hint, path, Icon]) => (
          <ListItemButton
            key={path}
            component={Link}
            href={"/admin/dashboard/" + path}
            sx={{
              borderTop: 1,
              borderColor: "divider",
              gap: 2,
              px: 3,
              py: 2.5,
            }}
          >
            <Avatar
              variant="rounded"
              sx={{ bgcolor: "background.default", color: "primary.main" }}
            >
              <Icon size={20} />
            </Avatar>
            <Box sx={{ flex: 1 }}>
              <Typography sx={{ fontWeight: 600 }}>{title}</Typography>
              <Typography variant="body2" color="text.secondary">
                {hint}
              </Typography>
            </Box>
            <ArrowRight size={18} />
          </ListItemButton>
        ))}
      </Card>
    </Box>
  );
}
