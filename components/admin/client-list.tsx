"use client";
import Link from "next/link";
import {
  Button,
  Card,
  Box,
  TextField,
  InputAdornment,
  Typography,
} from "@mui/material";
import { Search, Plus } from "lucide-react";
import { ClientCard } from "./client-card";
import { PaginationControls } from "./pagination-controls";
import { PageHeader } from "@/components/dashboard/page-header";
import { buildQueryString, type Pagination } from "@/lib/admin/pagination";
import type { OAuthClientSummary } from "@/lib/admin-api/oauth-clients";

const path = "/admin/dashboard/clients";
export function ClientList({
  clients,
  pagination,
  q,
}: {
  clients: OAuthClientSummary[];
  pagination: Pagination;
  q: string;
}) {
  const { pageSize } = pagination;
  return (
    <Box
      sx={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: 3 }}
    >
      <PageHeader
        title="OAuth Clients"
        description="Manage your registered OAuth applications"
      >
        <Button component={Link} href={path + "/new"}>
          <Plus size={17} />
          New Client
        </Button>
      </PageHeader>
      <Card data-testid="client-list">
        <Box
          component="form"
          role="search"
          action={path}
          method="get"
          sx={{
            p: 2.5,
            display: "flex",
            gap: 1.5,
            alignItems: "center",
            flexWrap: "wrap",
          }}
        >
          <input type="hidden" name="pageSize" value={pageSize} />
          <TextField
            key={q}
            type="search"
            name="q"
            defaultValue={q}
            placeholder="Search by name, ID or description"
            sx={{ flex: 1, minWidth: 180 }}
            slotProps={{
              input: {
                startAdornment: (
                  <InputAdornment position="start">
                    <Search size={18} />
                  </InputAdornment>
                ),
              },
              htmlInput: {
                "aria-label": "Search OAuth clients",
                "data-testid": "client-search-input",
              },
            }}
          />
          <Button type="submit">Search</Button>
          {q && (
            <Button
              variant="text"
              component={Link}
              href={path + buildQueryString({ pageSize })}
            >
              Clear
            </Button>
          )}
        </Box>
        {clients.length ? (
          clients.map((client) => (
            <ClientCard key={client.id} client={client} />
          ))
        ) : (
          <Typography color="text.secondary" align="center" sx={{ p: 4 }}>
            {q
              ? "No OAuth clients match your search."
              : "No OAuth clients registered yet."}
          </Typography>
        )}
        {clients.length > 0 && (
          <Box sx={{ p: 2, borderTop: 1, borderColor: "divider" }}>
            <PaginationControls
              pagination={pagination}
              hrefForPage={(page) =>
                path + buildQueryString({ page, pageSize, q })
              }
              itemLabel="client"
            />
          </Box>
        )}
      </Card>
    </Box>
  );
}
