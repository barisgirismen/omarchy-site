import { t } from '@/i18n/site'
import { date } from '@/i18n/format'
import { Link } from '@tanstack/react-router'
import work from '@/data/foundation-work.json'
import { cn } from '@/lib/utils'

type Entry = {
  name: string
  detail: string
  date: string | null
  post: string
  open?: boolean
}

/** A news post's path, as the router takes it. */
const NEWS_PATH = /^\/news\/(\d{4})\/(\d{2})\/([^/]+)\/$/

/** One line of the ledger: who or what, in a word or two how, and when,
 *  linking to the post that announced it. */
function Row({ entry }: { entry: Entry }) {
  const post = NEWS_PATH.exec(entry.post)
  const inner = (
    <>
      <span
        className={cn(
          'min-w-0 truncate font-sans text-sm font-medium group-hover:text-brand',
          entry.open ? 'text-text-secondary' : 'text-text',
        )}
      >
        {t(entry.name)}
      </span>
      <span className="min-w-0 truncate font-mono text-xs text-text-muted">
        {t(entry.detail)}
      </span>
      {entry.date ? (
        <time
          dateTime={entry.date}
          className="ml-auto shrink-0 font-mono text-xs text-text-muted tabular-nums"
        >
          {date('monthDay', new Date(entry.date), 'UTC')}
        </time>
      ) : null}
    </>
  )
  const row =
    'group flex min-h-11 items-baseline gap-3 py-2.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring'
  return (
    <li className="border-b border-border-subtle">
      {post ? (
        <Link
          to="/news/$year/$month/$slug/"
          params={{ year: post[1], month: post[2], slug: post[3] }}
          className={row}
        >
          {inner}
        </Link>
      ) : (
        <a href={entry.post} className={row}>
          {inner}
        </a>
      )}
    </li>
  )
}

function Group({
  title,
  description,
  entries,
}: {
  title: string
  description: string
  entries: ReadonlyArray<Entry>
}) {
  return (
    <div className="min-w-0">
      <h3 className="text-base font-medium text-text">{title}</h3>
      <p className="mt-1 min-h-[2lh] font-mono text-xs leading-relaxed text-text-muted [text-wrap:pretty]">
        {description}
      </p>
      <ul className="mt-3 border-t border-border-subtle">
        {entries.map((entry) => (
          <Row key={`${entry.name}-${entry.post}`} entry={entry} />
        ))}
      </ul>
    </div>
  )
}

/**
 * Where the patrons' money goes: the people the Omacom Foundation has
 * hired, the projects it sponsors, and its artists in residence, each a
 * line that links to the post announcing it. The patrons above are the
 * money in; this is the money out. src/data/foundation-work.json holds the
 * lines: a new hire, sponsorship or resident is a new line there, with
 * its post.
 */
export function FoundationWork() {
  return (
    <div className="mt-6 grid gap-x-8 gap-y-10 md:grid-cols-3 lg:mt-10">
      <Group
        title={t('On staff')}
        description={t('Full time at the Omacom Foundation, leading the work.')}
        entries={work.hires}
      />
      <Group
        title={t('Sponsored')}
        description={t(
          'Funding for the projects and people Omarchy stands on.',
        )}
        entries={work.sponsorships}
      />
      <Group
        title={t('Artists in residence')}
        description={t(
          'Six months, $2,500 a month and tokens, to make Omarchy beautiful. No roadmap.',
        )}
        entries={work.residents}
      />
    </div>
  )
}
