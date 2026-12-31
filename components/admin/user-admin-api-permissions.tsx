"use client";
import { useState, useTransition } from "react";
import {
  Alert,
  Autocomplete,
  Box,
  Button,
  Card,
  Checkbox,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import { updateUser } from "@/actions/admin/users/update";
import {
  READ_OAUTH_CLIENTS_PERMISSION as oauth,
  READ_USERS_PERMISSION as users,
  buildReadOAuthClientsPermissions,
  buildReadUsersPermissions,
  getReadOAuthClientsSelection,
  getReadUsersPermissionEnabled,
} from "@/lib/admin-api/permissions";

type Client = { id: string; name: string };
const options = [oauth, users];

export function UserAdminApiPermissions({
  clients,
  userId,
  stored,
}: {
  clients: Client[];
  userId: string;
  stored: string;
}) {
  const [access, setAccess] = useState(() =>
    getReadOAuthClientsSelection(stored),
  );
  const [readUsers, setReadUsers] = useState(() =>
    getReadUsersPermissionEnabled(stored),
  );
  const [pending, start] = useTransition();
  const [feedback, setFeedback] = useState<{
    success: boolean;
    message: string;
  }>();
  const selected = options.filter((p) =>
    p === oauth ? access.enabled : readUsers,
  );
  const scoped = access.enabled && access.scope === "selected";
  const invalid = scoped && !access.clientIds.length;
  const byId = new Map(clients.map((c) => [c.id, c]));
  function save() {
    if (invalid) return;
    setFeedback(undefined);
    start(async () => {
      try {
        const result = await updateUser(userId, {
          adminApiPermissions: [
            ...buildReadOAuthClientsPermissions(access),
            ...buildReadUsersPermissions(readUsers),
          ],
        });
        setFeedback({
          success: result.success,
          message: result.success
            ? "Permissions saved"
            : result.error || "Failed to save permissions",
        });
      } catch {
        setFeedback({ success: false, message: "Failed to save permissions" });
      }
    });
  }
  return (
    <Card sx={{ p: 3 }} data-testid="admin-api-permissions">
      <Stack spacing={2.5}>
        <Box>
          <Typography variant="h6">Admin API Permissions</Typography>
          <Typography variant="body2" color="text.secondary">
            Choose what this user can read through the admin APIs.
          </Typography>
        </Box>
        <Autocomplete
          multiple
          disableCloseOnSelect
          disabled={pending}
          options={options}
          value={selected}
          getOptionLabel={(p) => p.title}
          filterOptions={(items, { inputValue }) =>
            items.filter((p) =>
              (p.title + " " + p.key + " " + p.description)
                .toLowerCase()
                .includes(inputValue.trim().toLowerCase()),
            )
          }
          onChange={(_, next) => {
            setFeedback(undefined);
            setAccess({ ...access, enabled: next.includes(oauth) });
            setReadUsers(next.includes(users));
          }}
          renderOption={({ key, ...props }, p, { selected }) => (
            <li key={key} {...props}>
              <Checkbox checked={selected} tabIndex={-1} />
              <Box>
                <Typography variant="body2" sx={{ fontWeight: 600 }}>
                  {p.title}
                </Typography>
                <Typography variant="caption" color="text.secondary">
                  {p.description}
                </Typography>
              </Box>
            </li>
          )}
          renderInput={(params) => (
            <TextField {...params} label="API permissions" />
          )}
        />
        {access.enabled && (
          <TextField
            select
            label="Client access"
            disabled={pending}
            value={access.scope}
            slotProps={{
              select: { native: true },
              htmlInput: { "data-testid": "read-oauth-clients-scope" },
            }}
            onChange={(e) => {
              setFeedback(undefined);
              setAccess({
                ...access,
                scope: e.target.value === "all" ? "all" : "selected",
              });
            }}
          >
            <option value="selected">Selected OAuth clients</option>
            <option value="all">All OAuth clients</option>
          </TextField>
        )}
        {scoped && (
          <Autocomplete
            multiple
            disableCloseOnSelect
            disabled={pending}
            options={clients.map((c) => c.id)}
            value={access.clientIds}
            getOptionLabel={(id) => byId.get(id)?.name ?? id}
            getOptionKey={(id) => id}
            filterOptions={(ids, { inputValue }) =>
              ids.filter((id) =>
                (id + " " + byId.get(id)?.name)
                  .toLowerCase()
                  .includes(inputValue.trim().toLowerCase()),
              )
            }
            onChange={(_, clientIds) => {
              setFeedback(undefined);
              setAccess({ ...access, clientIds });
            }}
            renderOption={({ key, ...props }, id, { selected }) => (
              <li
                key={key}
                {...props}
                data-testid={"read-oauth-client-option-" + id}
              >
                <Checkbox checked={selected} tabIndex={-1} />
                {byId.get(id)?.name}{" "}
                <Typography
                  variant="caption"
                  color="text.secondary"
                  sx={{ ml: 1, overflowWrap: "anywhere" }}
                >
                  {id}
                </Typography>
              </li>
            )}
            renderInput={(params) => (
              <TextField
                {...params}
                label="OAuth clients"
                error={invalid}
                helperText={
                  invalid ? "Select at least one OAuth client." : undefined
                }
              />
            )}
          />
        )}
        {feedback && (
          <Alert severity={feedback.success ? "success" : "error"}>
            {feedback.message}
          </Alert>
        )}
        <Box>
          <Button disabled={invalid || pending} onClick={save}>
            {pending ? "Saving…" : "Save permissions"}
          </Button>
        </Box>
      </Stack>
    </Card>
  );
}
