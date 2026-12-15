"use client";

import { useState } from "react";
import Image from "next/image";
import { Shield } from "lucide-react";

export type ClientBrand = { name: string; iconUrl: string | null };

export function ClientIcon({ client }: { client: ClientBrand }) {
  const [failed, setFailed] = useState<string | null>(null);
  return client.iconUrl && failed !== client.iconUrl ? (
    <Image
      unoptimized
      src={client.iconUrl}
      alt=""
      width={80}
      height={80}
      className="mx-auto size-20 rounded-2xl object-contain"
      referrerPolicy="no-referrer"
      onError={() => setFailed(client.iconUrl)}
    />
  ) : (
    <div className="mx-auto flex size-20 items-center justify-center rounded-2xl bg-primary/10">
      <Shield className="size-10 text-primary" aria-hidden />
    </div>
  );
}
