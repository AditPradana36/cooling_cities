import { useState } from 'react';
import { IMAGE_SIZES } from './content/image-sizes';
import { ABOUT, ASSISTANTS, DATASETS, FUNDING, ICONS, INVESTIGATORS, NEWS, OUTPUTS, RELATED, CHAPTERS, type Person } from './content';

const Html = ({ html, as: Tag = 'div', className }: { html: string; as?: 'div' | 'p' | 'span'; className?: string }) => <Tag className={className} dangerouslySetInnerHTML={{ __html: html }} />;
const dim = (src: string) => { const d = IMAGE_SIZES[src]; return d ? { width: d[0], height: d[1] } : {}; };
const Prose = ({ items }: { items: string[] }) => <div className="prose">{items.map((p, i) => <Html key={i} as="p" html={p} />)}</div>;

function Head({ id, title, sub, onCity }: { id: string; title: string; sub: string; onCity: (b: string) => void }) {
  const idx = CHAPTERS.findIndex((x) => x.id === id), c = CHAPTERS[idx];
  return (
    <header className="head">
      <div className="eyebrow"><span className="plate">Plate {idx + 1} · {c.label}</span><button type="button" className="place" onClick={() => onCity(c.building)} aria-label={`Show the ${c.place} in the park`}>{c.place}<i aria-hidden>↗</i></button><span className="margin-note" aria-hidden>{c.note}</span></div>
      <h2><span className="inked">{title}</span></h2>
      <p className="sub">{sub}</p>
    </header>
  );
}

function Avatar({ p }: { p: Person }) {
  const [failed, setFailed] = useState(false);
  const initials = p.name.split(' ').filter((w) => /^[A-Z]/.test(w) && !/\.$/.test(w)).slice(0, 2).map((w) => w[0]).join('');
  if (!p.photo || failed) return <div className="avatar" aria-hidden>{initials}</div>;
  return <img className="avatar" src={p.photo} alt={p.name} loading="lazy" {...dim(p.photo)} onError={() => setFailed(true)} />;
}
function Member({ p }: { p: Person }) {
  return (
    <div className="member">
      <Avatar p={p} />
      <div>
        <p className="m-name">{p.name}</p>
        <p className="m-role">{p.role}</p>
        <Html as="p" className="m-aff" html={p.affiliation} />
        {p.thesis && <p className="m-thesis"><span>Undergraduate thesis</span>{p.thesis}</p>}
        <div className="m-links">
          {p.links.length ? p.links.map((l) => {
            const ext = !l.href.startsWith('mailto:');
            return <a key={l.label} href={l.href} className="icon-link" aria-label={l.label} title={l.label} {...(ext ? { target: '_blank', rel: 'noopener' } : {})} dangerouslySetInnerHTML={{ __html: ICONS[l.label] ?? ICONS.Site }} />;
          }) : <span className="pending">Contacts to be added</span>}
        </div>
      </div>
    </div>
  );
}

export function Story({ onCity, refs }: { onCity: (building: string) => void; refs: (id: string) => (el: HTMLElement | null) => void }) {
  const statusLabel = { published: 'Published', submitted: 'Submitted', progress: 'In development' } as const;
  const figs = RELATED[0]?.figures ?? [];
  const pairs = figs.filter((f) => f.pair), singles = figs.filter((f) => !f.pair);
  return (
    <>
      <section id="about" data-chapter="about" ref={refs('about')} className="chapter"><div className="panel">
        <Head id="about" title="About the project" sub="Building a Climate-Resilient Urban Ecosystem Index for Jakarta's parks, integrating ecological, environmental, and human dimensions." onCity={onCity} />
        <h3>Motivation</h3><Prose items={ABOUT.motivation} />
        <h3>Three core indicators</h3>
        <div className="indicators">{ABOUT.indicators.map((c) => <div className="indicator" key={c.title}><h4>{c.title}</h4><Html as="p" html={c.text} /></div>)}</div>
        <h3>Methodology in brief</h3><Prose items={ABOUT.methodology} />
        <h3>Why street-view imagery</h3><Prose items={ABOUT.streetview} />
      </div></section>

      <section id="outputs" data-chapter="outputs" ref={refs('outputs')} className="chapter"><div className="panel">
        <Head id="outputs" title="Publications and outputs" sub="Papers, conference contributions, and works-in-progress produced under the project." onCity={onCity} />
        <ul className="outputs">{OUTPUTS.map((o) => (
          <li key={o.title}>
            <span className={`status ${o.status}`}>{statusLabel[o.status]}</span>
            <p className="o-title">{o.title}</p><p className="o-authors">{o.authors}</p>
            <p className="o-venue">{o.venue}{o.doi && <> <a href={o.doi} target="_blank" rel="noopener">[DOI]</a></>}</p>
          </li>))}</ul>
        <p className="note">DOIs, preprint links, and full citations will be added as outputs progress.</p>
      </div></section>

      <section id="data" data-chapter="data" ref={refs('data')} className="chapter"><div className="panel">
        <Head id="data" title="Data and instruments" sub="Survey instruments, perception datasets, and street-view-derived indicators developed under the project." onCity={onCity} />
        {DATASETS.map((d) => (
          <div className="dataset" key={d.title}>
            <p className="d-meta">{d.meta}</p><h3>{d.title}</h3><Html as="p" html={d.description} />
            <div className="btns">{d.links.map((l) => l.disabled
              ? <span key={l.label} className="btn ghost" aria-disabled="true">{l.label}</span>
              : <a key={l.label} className="btn" href={l.href} target="_blank" rel="noopener">{l.label}</a>)}</div>
          </div>))}
        <p className="note">Additional datasets will be released through Zenodo or HuggingFace as the project progresses.</p>
      </div></section>

      <section id="related" data-chapter="related" ref={refs('related')} className="chapter"><div className="panel wide">
        <Head id="related" title="Related work" sub="Adjacent analyses and pilot studies that demonstrate the project's methodology in practice." onCity={onCity} />
        {RELATED.map((st) => (
          <div key={st.title}>
            <h3>{st.title}</h3><Prose items={st.body} />
            <div className="figs">{singles.map((f) => <figure key={f.src}><div className="frame"><img src={f.src} alt={f.alt} loading="lazy" {...dim(f.src)} /></div><figcaption>{f.caption}</figcaption></figure>)}</div>
            <div className="figs pair">{pairs.map((f) => <figure key={f.src}><div className="frame"><img src={f.src} alt={f.alt} loading="lazy" {...dim(f.src)} /></div><figcaption>{f.caption}</figcaption></figure>)}</div>
          </div>))}
      </div></section>

      <section id="funding" data-chapter="funding" ref={refs('funding')} className="chapter"><div className="panel">
        <Head id="funding" title="Funding" sub="Grants supporting the Cooling Cities, Warming Communities project." onCity={onCity} />
        <p className="prose-lead">This research is supported by the following grant.</p>
        <ul className="grants">{FUNDING.map((g) => <li key={g.title}><p className="g-title">{g.title}</p><p className="g-funder">{g.funder}</p><p className="g-meta">Effective {g.period}</p></li>)}</ul>
        <p className="note">Additional funding sources will be listed as the project progresses.</p>
      </div></section>

      <section id="news" data-chapter="news" ref={refs('news')} className="chapter"><div className="panel">
        <Head id="news" title="News and updates" sub="Project announcements, talks, dataset releases, and publications." onCity={onCity} />
        {NEWS.length === 0 ? <p className="note">No news yet. Updates will be posted here as the project progresses.</p> :
          <ul className="news">{NEWS.map((n) => (
            <li key={n.date + n.text.slice(0, 20)}>
              <time>{n.date}</time>
              <div>{n.image && <img className="news-img" src={n.image} alt={n.imageAlt ?? ''} loading="lazy" {...dim(n.image)} />}<Html html={n.text} /></div>
            </li>))}</ul>}
      </div></section>

      <section id="team" data-chapter="team" ref={refs('team')} className="chapter"><div className="panel wide">
        <Head id="team" title="Team and collaborators" sub="The researchers behind the project. For inquiries, dataset access, or collaboration proposals, please get in touch." onCity={onCity} />
        <p className="group">Principal investigator and co-investigators</p>
        <div className="members">{INVESTIGATORS.map((p) => <Member key={p.name} p={p} />)}</div>
        <p className="group">Research assistants</p>
        <div className="members">{ASSISTANTS.map((p) => <Member key={p.name} p={p} />)}</div>
      </div></section>
    </>
  );
}
