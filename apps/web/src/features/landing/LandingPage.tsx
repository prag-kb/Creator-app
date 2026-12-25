import Image from "next/image";
import { ProductPreview } from "./components/ProductPreview";
import { SignInForm } from "./components/SignInForm";

export function LandingPage() {
  return (
    // Phone and tablet: picture on top, form below. Computer: picture on the left, form on the right.
    <main className="grid min-h-dvh grid-rows-[auto_1fr] bg-white font-landing text-cocoa lg:grid-cols-[3fr_2fr] lg:grid-rows-1">
      <ProductPreview />

      <section className="mx-auto grid w-full max-w-xl content-start gap-5 p-6 md:py-10 lg:grid-rows-[auto_1fr] lg:content-stretch lg:px-10 lg:py-9 xl:px-18">
        <p className="flex items-center gap-2 text-lg font-bold">
          <Image src="/logo.svg" alt="" width={28} height={28} />
          CreatorApp
        </p>

        <div className="grid content-center gap-4">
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
    </main>
  );
}
