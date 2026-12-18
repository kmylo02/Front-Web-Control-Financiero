import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

/** Trazos de línea estilo Lucide (§1: nada de emojis). Sin innerHTML: se dibujan con bindings. */
type Shape =
  | { d: string }
  | { rect: readonly [x: number, y: number, w: number, h: number, rx: number] }
  | { circle: readonly [cx: number, cy: number, r: number] };

const ICONS = {
  dashboard: [
    { rect: [3, 3, 7, 9, 1.5] },
    { rect: [14, 3, 7, 5, 1.5] },
    { rect: [14, 12, 7, 9, 1.5] },
    { rect: [3, 16, 7, 5, 1.5] },
  ],
  calendar: [{ rect: [3, 5, 18, 16, 2] }, { d: 'M16 3v4' }, { d: 'M8 3v4' }, { d: 'M3 10h18' }],
  'arrow-up-right': [{ d: 'M7 17L17 7' }, { d: 'M9 7h8v8' }],
  'arrow-down-left': [{ d: 'M17 7L7 17' }, { d: 'M15 17H7V9' }],
  repeat: [
    { d: 'M17 2l4 4-4 4' },
    { d: 'M3 11v-1a4 4 0 0 1 4-4h14' },
    { d: 'M7 22l-4-4 4-4' },
    { d: 'M21 13v1a4 4 0 0 1-4 4H3' },
  ],
  download: [{ d: 'M12 3v12' }, { d: 'M7 10l5 5 5-5' }, { d: 'M5 21h14' }],
  calculator: [
    { rect: [5, 2.5, 14, 19, 2.5] },
    { d: 'M8.5 7h7' },
    { d: 'M8.5 12h.01' },
    { d: 'M12 12h.01' },
    { d: 'M15.5 12h.01' },
    { d: 'M8.5 16h.01' },
    { d: 'M12 16h.01' },
    { d: 'M15.5 16h.01' },
  ],
  minus: [{ d: 'M5 12h14' }],
  copy: [{ rect: [8, 8, 13, 13, 2] }, { d: 'M4 16V5a2 2 0 0 1 2-2h11' }],
  target: [{ circle: [12, 12, 9] }, { circle: [12, 12, 5] }, { circle: [12, 12, 1.5] }],
  'bar-chart': [{ d: 'M3 3v18h18' }, { d: 'M7 16v-4' }, { d: 'M12 16V8' }, { d: 'M17 16v-7' }],
  tag: [
    {
      d: 'M12.6 2.6A2 2 0 0 0 11.2 2H4a2 2 0 0 0-2 2v7.2a2 2 0 0 0 .6 1.4l8.7 8.7a2.4 2.4 0 0 0 3.4 0l6.6-6.6a2.4 2.4 0 0 0 0-3.4z',
    },
    { circle: [7.5, 7.5, 1.5] },
  ],
  bell: [{ d: 'M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9' }, { d: 'M10.3 21a1.94 1.94 0 0 0 3.4 0' }],
  plus: [{ d: 'M12 5v14' }, { d: 'M5 12h14' }],
  menu: [{ d: 'M4 7h16' }, { d: 'M4 12h16' }, { d: 'M4 17h16' }],
  x: [{ d: 'M18 6L6 18' }, { d: 'M6 6l12 12' }],
  user: [{ d: 'M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2' }, { circle: [12, 7, 4] }],
  settings: [
    { d: 'M4 21v-7' },
    { d: 'M4 10V3' },
    { d: 'M12 21v-9' },
    { d: 'M12 8V3' },
    { d: 'M20 21v-5' },
    { d: 'M20 12V3' },
    { d: 'M1 14h6' },
    { d: 'M9 8h6' },
    { d: 'M17 16h6' },
  ],
  logout: [
    { d: 'M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4' },
    { d: 'M16 17l5-5-5-5' },
    { d: 'M21 12H9' },
  ],
  check: [{ d: 'M5 12l5 5 9-10' }],
  'arrow-right': [{ d: 'M5 12h14' }, { d: 'M13 6l6 6-6 6' }],
  eye: [{ d: 'M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z' }, { circle: [12, 12, 3] }],
  'eye-off': [
    { d: 'M3 3l18 18' },
    { d: 'M10.6 5.1A10.4 10.4 0 0 1 12 5c6.5 0 10 7 10 7a17.6 17.6 0 0 1-3.2 4.2' },
    { d: 'M6.6 6.6C3.8 8.4 2 12 2 12s3.5 7 10 7a9.7 9.7 0 0 0 5.4-1.6' },
    { d: 'M9.9 9.9a3 3 0 0 0 4.2 4.2' },
  ],
  fingerprint: [
    { d: 'M12 11a2 2 0 0 0-2 2c0 1 0 3-.5 4.5' },
    { d: 'M14 13.1c0 2.6-.1 4.2-.7 6' },
    { d: 'M17.3 19c.6-1.6.7-3.7.7-5.9a6 6 0 0 0-12 0c0 .9 0 2.5-.3 3.8' },
    { d: 'M8.7 21.5c.4-1 .8-2.2 1-3.5' },
    { d: 'M5 6.5A9.6 9.6 0 0 1 12 3a9 9 0 0 1 9 9c0 1.4-.1 2.7-.4 4' },
    { d: 'M2.5 15c.3-1 .5-2 .5-3a8.9 8.9 0 0 1 1-3.6' },
  ],
  lock: [{ rect: [4, 11, 16, 10, 2] }, { d: 'M8 11V7a4 4 0 0 1 8 0v4' }],
  mail: [{ rect: [3, 5, 18, 14, 2] }, { d: 'M3 7l9 6 9-6' }],
  clock: [{ circle: [12, 12, 9] }, { d: 'M12 7v5l3 2' }],
  'chevron-left': [{ d: 'M15 6l-6 6 6 6' }],
  'chevron-right': [{ d: 'M9 6l6 6-6 6' }],
  'chevron-down': [{ d: 'M6 9l6 6 6-6' }],
  'alert-triangle': [
    { d: 'M10.3 3.9L1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z' },
    { d: 'M12 9v4' },
    { d: 'M12 17h.01' },
  ],
  'alert-circle': [{ circle: [12, 12, 10] }, { d: 'M12 8v4' }, { d: 'M12 16h.01' }],
  info: [{ circle: [12, 12, 10] }, { d: 'M12 16v-4' }, { d: 'M12 8h.01' }],
  trash: [{ d: 'M3 6h18' }, { d: 'M8 6V4h8v2' }, { d: 'M19 6l-1 14H6L5 6' }],
  'trash-lines': [
    { d: 'M3 6h18' },
    { d: 'M8 6V4h8v2' },
    { d: 'M19 6l-1 14H6L5 6' },
    { d: 'M10 11v6' },
    { d: 'M14 11v6' },
  ],
  more: [{ circle: [5, 12, 1] }, { circle: [12, 12, 1] }, { circle: [19, 12, 1] }],
  archive: [{ rect: [3, 4, 18, 5, 1.5] }, { d: 'M5 9v10a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V9' }, { d: 'M10 13h4' }],
  edit: [{ d: 'M12 20h9' }, { d: 'M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z' }],
  search: [{ circle: [11, 11, 7] }, { d: 'M20 20l-3.5-3.5' }],
  inbox: [
    { d: 'M22 12h-6l-2 3h-4l-2-3H2' },
    {
      d: 'M5.45 5.11L2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z',
    },
  ],
} as const satisfies Record<string, readonly Shape[]>;

export type IconName = keyof typeof ICONS;

@Component({
  selector: 'cf-icon',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'cf-icon', 'aria-hidden': 'true' },
  styles: `
    :host {
      display: inline-flex;
      flex: none;
      line-height: 0;
    }
  `,
  template: `
    <svg
      [attr.width]="size()"
      [attr.height]="size()"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      [attr.stroke-width]="strokeWidth()"
      stroke-linecap="round"
      stroke-linejoin="round"
      focusable="false"
    >
      @for (s of shapes(); track $index) {
        @if (s.d) {
          <svg:path [attr.d]="s.d" />
        } @else if (s.rect) {
          <svg:rect
            [attr.x]="s.rect[0]"
            [attr.y]="s.rect[1]"
            [attr.width]="s.rect[2]"
            [attr.height]="s.rect[3]"
            [attr.rx]="s.rect[4]"
          />
        } @else if (s.circle) {
          <svg:circle [attr.cx]="s.circle[0]" [attr.cy]="s.circle[1]" [attr.r]="s.circle[2]" />
        }
      }
    </svg>
  `,
})
export class IconComponent {
  readonly name = input.required<IconName>();
  readonly size = input(20);
  readonly strokeWidth = input(1.8);

  /** Normaliza las tres formas para que la plantilla no necesite type guards. */
  protected readonly shapes = computed(() =>
    (ICONS[this.name()] as readonly Shape[]).map((s) => ({
      d: 'd' in s ? s.d : null,
      rect: 'rect' in s ? s.rect : null,
      circle: 'circle' in s ? s.circle : null,
    })),
  );
}
