"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  Alert,
  Button,
  Dialog,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  Stack,
  Switch,
  TextField,
} from "@mui/material";
import { createUser } from "@/actions/admin/users/create";
import { updateUser } from "@/actions/admin/users/update";
import type { User } from "./user-row";

interface Props {
  user?: User;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess: () => void;
}
export function UserSheet({ user, open, onOpenChange, onSuccess }: Props) {
  const [pending, start] = useTransition();
  const [error, setError] = useState("");
  const router = useRouter();
  const close = () => {
    setError("");
    onOpenChange(false);
  };
  function submit(data: FormData) {
    const email = String(data.get("email"));
    const password = String(data.get("password"));
    const fields = {
      displayName: String(data.get("displayName")),
      username: String(data.get("username")) || null,
      emailVerified: data.has("verified"),
    };
    setError("");
    start(async () => {
      if (user) {
        const result = await updateUser(user.id, {
          ...fields,
          displayName: fields.displayName || null,
          email: email === user.email ? undefined : email,
          password: password || null,
        });
        if (!result.success)
          return setError(result.error || "Failed to update user");
        close();
        onSuccess();
      } else {
        const result = await createUser({
          ...fields,
          email,
          password,
          adminApiPermissions: [],
        });
        if (!result.success)
          return setError(result.error || "Failed to create user");
        close();
        router.push("/admin/dashboard/users/" + result.userId);
      }
    });
  }
  return (
    <Dialog
      open={open}
      onClose={pending ? undefined : close}
      fullWidth
      maxWidth="sm"
      data-testid="user-sheet"
    >
      <DialogTitle>{user ? "Edit User" : "Create User"}</DialogTitle>
      <DialogContent>
        <Stack
          component="form"
          onSubmit={(e) => {
            e.preventDefault();
            submit(new FormData(e.currentTarget));
          }}
          spacing={2.5}
          sx={{ pt: 1 }}
        >
          {error && <Alert severity="error">{error}</Alert>}
          <TextField
            name="email"
            type="email"
            required
            label="Email"
            disabled={pending}
            defaultValue={user?.email}
            slotProps={{ htmlInput: { "data-testid": "user-email-input" } }}
          />
          <TextField
            name="password"
            type="password"
            required={!user}
            autoComplete="new-password"
            label={user ? "New password (optional)" : "Password"}
            disabled={pending}
            slotProps={{
              htmlInput: { minLength: 8, "data-testid": "user-password-input" },
            }}
          />
          <TextField
            name="displayName"
            label="Display Name"
            disabled={pending}
            defaultValue={user?.displayName ?? ""}
            slotProps={{
              htmlInput: { "data-testid": "user-displayname-input" },
            }}
          />
          <TextField
            name="username"
            label="Username"
            disabled={pending}
            defaultValue={user?.username ?? ""}
            helperText="Letters, numbers, and underscores only"
            slotProps={{ htmlInput: { "data-testid": "user-username-input" } }}
          />
          <FormControlLabel
            control={
              <Switch
                name="verified"
                defaultChecked={!!user?.emailVerified}
                disabled={pending}
                data-testid="user-verified-toggle"
              />
            }
            label="Email Verified"
          />
          {user ? (
            <Button
              component={Link}
              variant="text"
              href={"/admin/dashboard/users/" + user.id}
            >
              Manage permissions and roles
            </Button>
          ) : (
            <Alert severity="info">
              Set permissions and roles on the next page.
            </Alert>
          )}
          <Stack direction="row" spacing={1}>
            <Button
              type="submit"
              data-testid="user-submit-button"
              disabled={pending}
            >
              {user ? "Save Changes" : "Create User"}
            </Button>
            <Button variant="text" disabled={pending} onClick={close}>
              Cancel
            </Button>
          </Stack>
        </Stack>
      </DialogContent>
    </Dialog>
  );
}
