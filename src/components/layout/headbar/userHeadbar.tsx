"use client";

import { Heart, LogOut, Receipt, User } from "lucide-react";
import { ButtonLink } from "@/components/userComponent/shared/buttonLink";
import { BrandLogo } from "../shared/brandLogo";
import { LOGOUT_HREF, USER_NAV } from "../shared/navigation";
import { type HeadbarAccount, ProfileMenu, type ProfileLink } from "../shared/profileMenu";
import { HeadbarActions } from "./headbarActions";
import { HeadbarShell } from "./headbarShell";
import { NavPills } from "./navPills";
import { UserBottomNav } from "./userBottomNav";

const PROFILE_LINKS: ProfileLink[] = [
  { label: "Profile", href: "/profile", icon: User },
  { label: "My orders", href: "/orders", icon: Receipt },
  { label: "Saved events", href: "/saved", icon: Heart },
  { label: "Log out", href: LOGOUT_HREF, icon: LogOut },
];

/** `account` is null for visitors browsing events before they sign in. */
export function UserHeadbar({ account, unread }: { account: HeadbarAccount | null; unread: number }) {
  return (
    <>
      <HeadbarShell>
        {/* 1fr | auto | 1fr keeps the nav centred on the page, and the side
            columns never shrink below their content, so nothing overlaps. */}
        <div className="grid h-full grid-cols-[minmax(max-content,1fr)_auto_minmax(max-content,1fr)] items-center gap-3">
          <BrandLogo href="/home" className="justify-self-start" />
          <div className="hidden md:block">
            <NavPills items={USER_NAV} />
          </div>
          <div className="col-start-3 flex items-center gap-2 justify-self-end">
            {account ? (
              <>
                <HeadbarActions notificationsHref="/notifications" unread={unread} />
                <ProfileMenu name={account.name} email={account.email} links={PROFILE_LINKS} />
              </>
            ) : (
              <ButtonLink href="/login" className="h-12 rounded-full bg-accent-lime px-6 font-semibold text-bg-base">
                Sign in
              </ButtonLink>
            )}
          </div>
        </div>
      </HeadbarShell>
      <UserBottomNav items={USER_NAV} />
    </>
  );
}
