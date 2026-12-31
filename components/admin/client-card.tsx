"use client";
import Link from "next/link";
import { Avatar, Box, Chip, ListItemButton, Typography } from "@mui/material";
import { Blocks, ChevronRight } from "lucide-react";
import type { OAuthClientSummary } from "@/lib/admin-api/oauth-clients";

export function ClientCard({ client }: { client: OAuthClientSummary }) {
  return (
    <ListItemButton
      component={Link}
      href={"/admin/dashboard/clients/" + client.id}
      sx={{
        gap: 2,
        py: 2,
        px: { xs: 1.5, sm: 3 },
        borderTop: 1,
        borderColor: "divider",
      }}
    >
      <Avatar
        src={client.iconUrl || undefined}
        variant="rounded"
        sx={{ bgcolor: "background.default", color: "primary.main" }}
      >
        <Blocks size={21} />
      </Avatar>
      <Box sx={{ minWidth: 0, flex: 1 }}>
        <Typography component="h3" noWrap sx={{ fontWeight: 600 }}>
          {client.name}
        </Typography>
        <Typography color="text.secondary" variant="body2" noWrap>
          {client.description}
        </Typography>
        <Typography color="text.secondary" variant="caption">
          Created{" "}
          {client.createdAt.toLocaleDateString("en-US", { timeZone: "UTC" })}
        </Typography>
      </Box>
      {client.isFirstParty && (
        <Chip
          color="primary"
          variant="outlined"
          size="small"
          label="First-party"
        />
      )}
      <Typography
        variant="body2"
        color="primary"
        sx={{ display: { xs: "none", sm: "block" }, fontWeight: 600 }}
      >
        Manage
      </Typography>
      <ChevronRight size={17} />
    </ListItemButton>
  );
}
