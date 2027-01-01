"use client";

import { useState } from "react";

import { MyLoginDialog } from "@/components/layout/my-login-dialog";

/** Any button that opens the admin's own Email & password dialog. */
export function LoginButton({ email, className, children }: { email: string | null; className?: string; children: React.ReactNode }) {
  const [isOpen, setOpen] = useState(false);
  return (
    <>
      <button type="button" className={className} onClick={() => setOpen(true)}>
        {children}
      </button>
      {isOpen && <MyLoginDialog email={email} onClose={() => setOpen(false)} />}
    </>
  );
}
