import { ManualAdd } from "@/components/ManualAdd";
import { SearchPanel } from "@/components/SearchPanel";
import { getSearchProvider } from "@/lib/search-provider";

export const dynamic = "force-dynamic";

export default function SearchPage() {
  const state = getSearchProvider();
  return (
    <div className="stack">
      <div className="page-head">
        <h1>Search</h1>
        <p>Find organisers on Google and other public web pages, one search at a time.</p>
      </div>

      {state.configured ? (
        <div className="notice notice-info">
          Search provider connected ({state.provider.name}). Only public web pages are read, politely and within robots.txt. Social media pages are
          never opened: for those results only the account name from the web address and search snippet is saved.
        </div>
      ) : (
        <div className="notice notice-warn" role="status">
          <p>
            <strong>Search provider not configured.</strong> Searching is switched off until a search key is added. You can still add contacts by hand
            below.
          </p>
          <p className="small">
            To switch it on, add <code>OUTREACH_SEARCH_API_KEY</code> and (for Google Programmable Search){" "}
            <code>OUTREACH_SEARCH_ENGINE_ID</code> as secrets in the dashboard, then republish. A key without an engine id uses Brave Search.
          </p>
        </div>
      )}

      <section className="card">
        <SearchPanel configured={state.configured} />
      </section>

      <section className="card stack-sm">
        <div>
          <h2>Add a contact manually</h2>
          <p className="muted small">Use this for anything you find yourself, or while searching is not configured.</p>
        </div>
        <ManualAdd />
      </section>
    </div>
  );
}
