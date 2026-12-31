"use client";
import { TextField, IconButton, InputAdornment } from "@mui/material";
import { Search, X, Loader2 } from "lucide-react";
export function UserSearch({
  value,
  onChange,
  isSearching,
}: {
  value: string;
  onChange: (s: string) => void;
  isSearching?: boolean;
}) {
  return (
    <TextField
      data-testid="user-search"
      placeholder="Search by email, username, or name..."
      value={value}
      onChange={(e) => onChange(e.target.value)}
      sx={{ maxWidth: 480, mr: 2 }}
      slotProps={{
        htmlInput: {
          "aria-label": "Search users",
          "data-testid": "user-search-input",
        },
        input: {
          startAdornment: (
            <InputAdornment position="start">
              <Search size={18} />
            </InputAdornment>
          ),
          endAdornment: isSearching ? (
            <Loader2
              size={16}
              className="animate-spin"
              data-testid="user-search-loading"
            />
          ) : value ? (
            <IconButton
              aria-label="Clear search"
              data-testid="user-search-clear"
              onClick={() => onChange("")}
            >
              <X size={16} />
            </IconButton>
          ) : null,
        },
      }}
    />
  );
}
