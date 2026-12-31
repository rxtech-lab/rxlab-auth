"use client";
import { useState, useTransition } from "react";
import {
  Alert,
  Autocomplete,
  Box,
  Button,
  Card,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import { setUserRoleAssignments } from "@/actions/admin/users/roles";

type Role = {
  id: string;
  clientId: string;
  name: string;
  key: string;
  app: string;
};
export function UserRoleAssignments({
  userId,
  roles,
  assigned,
}: {
  userId: string;
  roles: Role[];
  assigned: string[];
}) {
  const [value, setValue] = useState(() =>
    roles.filter((r) => assigned.includes(r.id)),
  );
  const [pending, start] = useTransition();
  const [feedback, setFeedback] = useState<{
    success: boolean;
    message: string;
  }>();
  function save() {
    const groups = new Map<string, string[]>();
    for (const role of value)
      groups.set(role.clientId, [
        ...(groups.get(role.clientId) ?? []),
        role.id,
      ]);
    start(async () => {
      try {
        const result = await setUserRoleAssignments({
          userId,
          assignments: Array.from(groups, ([clientId, roleIds]) => ({
            clientId,
            roleIds,
          })),
        });
        setFeedback({
          success: result.success,
          message: result.success
            ? "Roles saved"
            : result.error || "Failed to save roles",
        });
      } catch {
        setFeedback({ success: false, message: "Failed to save roles" });
      }
    });
  }
  return (
    <Card sx={{ p: 3 }}>
      <Stack spacing={2.5}>
        <Typography variant="h6">Application roles</Typography>
        <Autocomplete
          multiple
          disableCloseOnSelect
          options={roles}
          value={value}
          disabled={pending}
          getOptionKey={(r) => r.id}
          isOptionEqualToValue={(a, b) => a.id === b.id}
          getOptionLabel={(r) => r.app + " · " + r.name + " (" + r.key + ")"}
          onChange={(_, next) => {
            setValue(next);
            setFeedback(undefined);
          }}
          renderInput={(params) => (
            <TextField {...params} label="Search applications and roles" />
          )}
        />
        {feedback && (
          <Alert severity={feedback.success ? "success" : "error"}>
            {feedback.message}
          </Alert>
        )}
        <Box>
          <Button variant="outlined" disabled={pending} onClick={save}>
            Save roles
          </Button>
        </Box>
      </Stack>
    </Card>
  );
}
