"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useCurrentEnterprise } from "@ihp/enterprise-runtime";
import { useAuth } from "@ihp/auth";
import {
  isBlogModuleEnabled,
  subscribeToBlogGovernance,
  syncBlogGovernanceFromServer,
  type BlogCategory,
  type BlogManageItem,
} from "@ihp/shared";
import { canManageEnterpriseArticles } from "./article-permissions";
import { useAdminLinkedEntityBlogPostsQuery } from "./useAdminLinkedEntityBlogPostsQuery";
import { useLinkedEntityBlogPostsQuery, type LinkedEntityBlogPostsResult } from "./useBlogQueries";

type ContextualModule = "events" | "trainings" | "products" | "services";

/** Props for the Blog & News tab embedded in an Enterprise listing detail page. */
export interface ContextualModuleBlogsTabProps {
  module: ContextualModule;
  entityId: string;
  entityTitle: string;
  entityCategory?: string | null;
  /**
   * Hides Enterprise authoring controls and reads through Super Admin endpoints.
   * Platform Admin uses this when it inspects a listing without management actions.
   */
  readOnly?: boolean;
}

type LinkedArticlesTabProps = Omit<ContextualModuleBlogsTabProps, "readOnly">;

const MODULE_LABELS = {
  events: "Event",
  trainings: "Training",
  products: "Product",
  services: "Service",
} as const;

function statusLabel(status: BlogManageItem["status"]): string {
  return status.replaceAll("_", " ");
}

function useBlogModuleAvailability(module: ContextualModule): boolean {
  const [isModuleActive, setIsModuleActive] = useState(() => isBlogModuleEnabled(module));

  useEffect(() => {
    setIsModuleActive(isBlogModuleEnabled(module));
    void syncBlogGovernanceFromServer().then(() => setIsModuleActive(isBlogModuleEnabled(module))).catch(() => {});
    return subscribeToBlogGovernance((governance) => setIsModuleActive(governance[module] ?? true));
  }, [module]);

  return isModuleActive;
}

interface LinkedArticlesViewProps extends LinkedArticlesTabProps {
  readonly linkedPosts: LinkedEntityBlogPostsResult;
  readonly readOnly: boolean;
  readonly contextError?: string;
  readonly addDisabled?: boolean;
  readonly onAddArticle?: () => void;
}

function LinkedArticlesView({
  module,
  entityTitle,
  linkedPosts,
  readOnly,
  contextError = "",
  addDisabled = false,
  onAddArticle,
}: LinkedArticlesViewProps) {
  const { posts, categories, loading, error: linkedError } = linkedPosts;
  const error = contextError || linkedError;
  const moduleLabel = MODULE_LABELS[module];

  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#e1ebe6] bg-white p-6 shadow-sm">
        <div>
          <span className="rounded-full bg-[#f0faf5] px-2.5 py-1 text-xs font-bold uppercase tracking-wider text-[#1f6a58]">Blogs &amp; News</span>
          <h2 className="mt-2 text-xl font-bold text-[#06201c]">Articles for {entityTitle}</h2>
          <p className="mt-1 text-sm text-[#52736a]">
            {readOnly
              ? `Articles linked to this ${moduleLabel.toLowerCase()} are shown here for review.`
              : `Add an article linked to this ${moduleLabel.toLowerCase()}. The standard My Posts authoring form applies all configured fields and validation.`}
          </p>
        </div>
        {!readOnly && onAddArticle && (
          <button
            type="button"
            disabled={addDisabled}
            onClick={onAddArticle}
            className="inline-flex items-center gap-2 rounded-xl bg-[#1f6a58] px-4 py-2 text-xs font-semibold text-white shadow-xs hover:bg-[#175245] disabled:cursor-not-allowed disabled:opacity-50"
          >
            Add Article
          </button>
        )}
      </div>

      {error && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm font-semibold text-red-700">{error}</p>}

      <div className="overflow-hidden rounded-2xl border border-[#e1ebe6] bg-white shadow-sm">
        <div className="border-b border-[#edf3f0] px-6 py-4"><h3 className="font-bold text-[#06201c]">Linked Articles ({posts.length})</h3></div>
        {loading ? (
          <div className="p-8 text-center text-sm text-[#52736a]">Loading linked articles…</div>
        ) : posts.length === 0 ? (
          <div className="p-12 text-center">
            <p className="text-sm font-semibold text-[#06201c]">No articles linked to this {moduleLabel.toLowerCase()} yet.</p>
            <p className="mt-1 text-xs text-[#52736a]">
              {readOnly ? "Linked articles will appear here once an Enterprise Admin submits them." : "Use Add Article to create the first linked draft."}
            </p>
          </div>
        ) : (
          <div className="divide-y divide-[#edf3f0]">
            {posts.map((post) => {
              const category = categories.find((item) => item.id === post.category_id)?.name ?? post.category ?? "Uncategorized";
              const viewHref = readOnly
                ? `/blog-approval-queue?post_id=${encodeURIComponent(post.id)}`
                : `/admin/my-blogs/${encodeURIComponent(post.id)}`;
              const editHref = post.status === "published"
                ? `/admin/blogs/edit-revision?id=${encodeURIComponent(post.id)}`
                : `/admin/my-blogs?edit=${encodeURIComponent(post.id)}`;
              return (
                <div key={post.id} className="flex flex-wrap items-center justify-between gap-4 p-5 transition-colors hover:bg-[#f9fcfa]">
                  <div className="min-w-[280px] flex-1">
                    <div className="flex flex-wrap items-center gap-2"><span className="rounded-full bg-[#f0faf5] px-2 py-0.5 text-[11px] font-bold uppercase text-[#1f6a58]">{post.kind}</span><span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-bold capitalize text-slate-700">{statusLabel(post.status)}</span><span className="text-xs text-[#7f9d94]">{category}</span></div>
                    <h4 className="mt-1 text-base font-bold text-[#06201c]">{post.title || "Untitled post"}</h4>
                    {post.excerpt && <p className="mt-1 line-clamp-2 text-xs text-[#52736a]">{post.excerpt}</p>}
                  </div>
                  <div className="flex items-center gap-3 text-right">
                    <time dateTime={post.updated_at} className="hidden text-xs text-[#7f9d94] sm:inline">Updated {new Date(post.updated_at).toLocaleDateString()}</time>
                    {!readOnly && (
                      <Link href={editHref} className="rounded-lg border border-[#d7e5df] bg-white px-2.5 py-1 text-xs font-semibold text-[#1f6a58] hover:bg-[#f4faf7]">Edit</Link>
                    )}
                    <Link href={viewHref} className="text-xs font-semibold text-[#52736a] hover:text-[#06201c] hover:underline">View</Link>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}

function EnterpriseLinkedArticlesTab({
  module,
  entityId,
  entityTitle,
  entityCategory,
}: LinkedArticlesTabProps) {
  const router = useRouter();
  const { enterpriseId, isLoadingEnterprise, enterpriseError } = useCurrentEnterprise();
  const { roles, isLoading: isLoadingAuth } = useAuth();
  const canCreateArticle = canManageEnterpriseArticles(roles, isLoadingAuth);
  const isModuleActive = useBlogModuleAvailability(module);
  const linkedPosts = useLinkedEntityBlogPostsQuery(
    module,
    entityId,
    enterpriseId,
    !isLoadingEnterprise && Boolean(enterpriseId),
  );

  if (!isModuleActive) return null;

  const createHref = `/admin/my-blogs?context_module=${encodeURIComponent(module)}&context_entity_id=${encodeURIComponent(entityId)}&context_entity_title=${encodeURIComponent(entityTitle)}${entityCategory ? `&context_entity_category=${encodeURIComponent(entityCategory)}` : ""}`;

  return (
    <LinkedArticlesView
      module={module}
      entityId={entityId}
      entityTitle={entityTitle}
      entityCategory={entityCategory}
      linkedPosts={linkedPosts}
      readOnly={!canCreateArticle}
      contextError={enterpriseError ?? (enterpriseId ? linkedPosts.error : "")}
      addDisabled={isLoadingEnterprise || !enterpriseId}
      onAddArticle={() => router.push(createHref)}
    />
  );
}

function ReadOnlyLinkedArticlesTab({ module, entityId, entityTitle, entityCategory }: LinkedArticlesTabProps) {
  const isModuleActive = useBlogModuleAvailability(module);
  const linkedPosts = useAdminLinkedEntityBlogPostsQuery(module, entityId);

  if (!isModuleActive) return null;

  return (
    <LinkedArticlesView
      module={module}
      entityId={entityId}
      entityTitle={entityTitle}
      entityCategory={entityCategory}
      linkedPosts={linkedPosts}
      readOnly
    />
  );
}

/** Displays Enterprise articles linked to one listing; read-only mode uses Super Admin APIs. */
export default function ContextualModuleBlogsTab({ readOnly = false, ...props }: ContextualModuleBlogsTabProps) {
  return readOnly ? <ReadOnlyLinkedArticlesTab {...props} /> : <EnterpriseLinkedArticlesTab {...props} />;
}
