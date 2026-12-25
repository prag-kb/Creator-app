import type { Metadata } from "next";
import { FreshOnNavigate } from "@/components/shared/FreshOnNavigate";
import { CreatorHome } from "@/features/home";

export const metadata: Metadata = {
  title: "Home",
};

export default function HomePage() {
  return (
    <FreshOnNavigate>
      <CreatorHome />
    </FreshOnNavigate>
  );
}
