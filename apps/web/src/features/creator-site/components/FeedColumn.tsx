import { PmButton } from "@/components/ui";
import { ImagePlaceholder, Pin } from "@/components/icons";
import { DEMO_SITE, type DemoPost } from "@/constants/demoContent";
import { outlineButtonClass } from "@/styles/site";

/** Empty photo tile (Figma: grey card with an image icon), optionally a dark "+N" overflow tile. */
function PhotoTile({ more, className = "" }: { more?: number; className?: string }) {
  return (
    <div className={`flex items-center justify-center ${more ? "bg-[#4a4a4a]" : "bg-[#d8d6d1]"} ${className}`}>
      {more ? (
        <span className="text-2xl font-semibold text-white">+{more}</span>
      ) : (
        <ImagePlaceholder className="size-6 text-text-primary/60" />
      )}
    </div>
  );
}

function PostMedia({ layout }: { layout: "five" | "three" }) {
  return (
    // Figma: one rounded block, tiles separated by thin white lines.
    <div className="mt-3 grid h-[300px] grid-cols-[280px_1fr] gap-0.5 overflow-hidden rounded-xl">
      <PhotoTile />
      {layout === "five" ? (
        <div className="grid grid-cols-2 grid-rows-2 gap-0.5">
          <PhotoTile />
          <PhotoTile />
          <PhotoTile />
          <PhotoTile more={3} />
        </div>
      ) : (
        <div className="grid grid-rows-2 gap-0.5">
          <PhotoTile />
          <PhotoTile />
        </div>
      )}
    </div>
  );
}

function Post({ post }: { post: DemoPost }) {
  return (
    <article className="border-b border-border-default py-5 last:border-b-0">
      <p className="flex items-center gap-1.5 text-xs text-text-secondary">
        {post.pinned && (
          <>
            <Pin className="size-3" />
            <span className="font-medium text-text-primary">Pinned</span>
            <span aria-hidden="true">·</span>
          </>
        )}
        {post.age}
      </p>

      {post.layout === "text" ? (
        <>
          <p className="mt-2 text-sm leading-6 text-text-primary">{post.text}</p>
          <p className="mt-1 text-xs font-semibold text-text-primary">see more</p>
        </>
      ) : (
        <>
          <PostMedia layout={post.layout} />
          {"caption" in post && <p className="mt-3 text-sm text-text-primary">{post.caption}</p>}
        </>
      )}
    </article>
  );
}

/** Middle column: All / Members Only / Public chips, then the posts. */
export function FeedColumn() {
  return (
    <div>
      <div className="flex gap-2">
        {DEMO_SITE.feedFilters.map((filter, index) => (
          <PmButton
            key={filter}
            className={`h-8 rounded-full px-4 text-[13px] font-medium ${
              index === 0
                ? "[--button-bg:var(--color-text-primary)] [--button-bg-hover:var(--color-text-primary)] [--button-fg:white]"
                : outlineButtonClass
            }`}
          >
            {filter}
          </PmButton>
        ))}
      </div>

      <h3 className="mt-5 text-sm font-semibold text-text-primary">Recent</h3>
      {DEMO_SITE.posts.map((post) => (
        <Post key={post.id} post={post} />
      ))}
    </div>
  );
}
