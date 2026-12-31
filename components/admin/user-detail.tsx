"use client";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Avatar, Button, Box, Card, Chip, Typography } from "@mui/material";
import type { User } from "@/lib/db/schema";
import { UserAdminApiPermissions } from "./user-admin-api-permissions";
import { UserRoleAssignments } from "./user-role-assignments";
import type { ComponentProps, ReactNode } from "react";

type Props = {
  user: Pick<
    User,
    | "id"
    | "email"
    | "displayName"
    | "username"
    | "emailVerified"
    | "createdAt"
    | "adminApiPermissions"
  >;
  clients: { id: string; name: string }[];
  roles: ComponentProps<typeof UserRoleAssignments>["roles"];
  assigned: string[];
  children: ReactNode;
};
export function UserDetail({
  user,
  clients,
  roles,
  assigned,
  children,
}: Props) {
  const title = user.displayName || user.email;
  return (
    <Box
      sx={{ display: "grid", gap: 2.5, gridTemplateColumns: "minmax(0,1fr)" }}
    >
      <Box>
        <Button variant="text" component={Link} href="/admin/dashboard/users">
          <ArrowLeft size={16} />
          Back to users
        </Button>
      </Box>
      <Box
        sx={{ display: "flex", gap: 2, alignItems: "center", flexWrap: "wrap" }}
      >
        <Avatar
          sx={{
            bgcolor: "primary.main",
            color: "primary.contrastText",
            width: 52,
            height: 52,
          }}
        >
          {title[0].toUpperCase()}
        </Avatar>
        <Box sx={{ overflowWrap: "anywhere", minWidth: 0, flex: 1 }}>
          <Typography component="h1" variant="h5" sx={{ fontWeight: 650 }}>
            {title}
          </Typography>
          <Typography color="text.secondary" variant="body2">
            {user.email}
            {user.username && " · @" + user.username} · Created{" "}
            {user.createdAt.toLocaleDateString("en-US", { timeZone: "UTC" })}
          </Typography>
        </Box>
        <Chip
          size="small"
          variant="outlined"
          color={user.emailVerified ? "success" : "warning"}
          label={user.emailVerified ? "Verified" : "Unverified"}
        />
      </Box>
      <Box
        sx={{
          display: "grid",
          gridTemplateColumns: {
            xs: "minmax(0,1fr)",
            lg: "minmax(0, 3fr) minmax(0, 2fr)",
          },
          alignItems: "start",
          gap: 2.5,
        }}
      >
        <UserAdminApiPermissions
          userId={user.id}
          clients={clients}
          stored={user.adminApiPermissions}
        />
        <UserRoleAssignments
          userId={user.id}
          roles={roles}
          assigned={assigned}
        />
      </Box>
      <Card sx={{ p: 3 }}>
        <Typography variant="h6" sx={{ mb: 2 }}>
          Signed-in applications
        </Typography>
        {children}
      </Card>
    </Box>
  );
}
