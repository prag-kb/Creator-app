import Image from "next/image";
import { ProductPreview } from "./components/ProductPreview";
import { SignInForm } from "./components/SignInForm";

export function LandingPage() {
  return (
    // Phone: picture on top, form below. Computer: form on the left, picture on the right.
    <main className="flex min-h-dvh flex-col-reverse justify-end bg-white font-landing text-cocoa lg:grid lg:grid-cols-[2fr_3fr]">
      <section className="flex flex-col gap-5 p-6 lg:px-18 lg:py-9">
        <p className="flex items-center gap-2 text-lg font-bold">
          <Image src="/logo.svg" alt="" width={28} height={28} />
          CreatorApp
        </p>

        <div className="flex flex-col gap-4 lg:my-auto">
          <h1 className="text-balance text-3xl font-bold tracking-tight lg:text-5xl">
            Every call and shoot in one place
          </h1>
          <p className="text-cocoa-muted lg:mb-4 lg:text-lg">
            CreatorApp is an AI-powered platform for creators. Type what you need and the
            assistant updates your bookings.
          </p>
          <SignInForm />
        </div>
      </section>

      <ProductPreview />
    </main>
  );
}
