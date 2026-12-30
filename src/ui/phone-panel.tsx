import { type ReactNode, useEffect, useRef, useState } from 'react';
import type { Sheet } from '@/domain/sheet';
import { linkCode, pageLink } from '@/infrastructure/page-link';
import { useWords } from './language';

interface Props {
  readonly id: string;
  readonly sheet: Sheet;
  /** Chooses the page, when there are several. */
  readonly picker: ReactNode;
}

/** Carries one page to a phone, inside the code itself. */
export const PhonePanel = ({ id, sheet, picker }: Props) => {
  const { phone, account } = useWords();
  /** Undefined while it is being made; null when the page does not fit in a code. */
  const [made, setMade] = useState<{ sheet: Sheet; link: string | null }>();
  const [copied, setCopied] = useState<string | null>(null);
  useEffect(() => {
    let stale = false;
    void pageLink(window.location.origin, sheet)
      // An old browser cannot pack the page. The advice is the same: use a team.
      .catch(() => null)
      .then((link) => {
        if (!stale) setMade({ sheet, link });
      });
    return () => {
      stale = true;
    };
  }, [sheet]);
  const link = made?.sheet === sheet ? made.link : undefined;

  return (
    <div id={id} className="phone">
      {picker}
      {link === null && <p role="status">{phone.tooLong}</p>}
      {link && (
        <>
          <Code link={link} label={phone.code(sheet.id)} />
          <div>
            <p>{phone.help}</p>
            <p>{phone.stays}</p>
            <button
              type="button"
              onClick={() => {
                navigator.clipboard.writeText(link).then(
                  () => setCopied(link),
                  () => setCopied(null),
                );
              }}
            >
              {account.copy}
            </button>
            <p role="status">{copied === link ? account.copied : ''}</p>
          </div>
        </>
      )}
    </div>
  );
};

/** Readers need four empty modules around the code. */
const QUIET = 4;

const Code = ({ link, label }: { readonly link: string; readonly label: string }) => {
  const { size, path } = linkCode(link);
  const side = size + 2 * QUIET;
  const picture = useRef<SVGSVGElement>(null);
  // The message bar at the bottom would cover part of the code, and then no phone can read it.
  useEffect(() => {
    // In braces: newer browsers return a promise, and React would take it for a clean-up.
    picture.current?.scrollIntoView({ block: 'center' });
  }, []);
  return (
    <svg
      ref={picture}
      role="img"
      aria-label={label}
      viewBox={`${-QUIET} ${-QUIET} ${side} ${side}`}
      shapeRendering="crispEdges"
    >
      <rect x={-QUIET} y={-QUIET} width={side} height={side} fill="#fff" />
      <path d={path} fill="#000" />
    </svg>
  );
};
