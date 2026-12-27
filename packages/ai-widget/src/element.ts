import { InsightClient, WidgetError, type Entity, type Insight, type ReviewPatch } from './api';
import { h } from './dom';
import { clock, dateText, entityStatus, entityType, result, sentiment, speaker, valueText } from './format';
import { styles } from './styles';

// Máy chủ phát file script cũng là máy chủ API, nên thường không phải khai báo api-base.
const scriptOrigin = document.currentScript instanceof HTMLScriptElement && document.currentScript.src ? new URL(document.currentScript.src).origin : location.origin;
const POLL_MS = 5000;

export class KalloInsightElement extends HTMLElement {
  static observedAttributes = ['analysis-id', 'token-url', 'api-base'];

  private readonly root = this.attachShadow({ mode: 'open' });
  private client: InsightClient | null = null;
  private data: Insight | null = null;
  private error = '';
  private notice = '';
  private editing = '';
  private busy = false;
  private confirmed = false;
  private talkOpen = false;
  private readonly audio = h('audio', { controls: true, preload: 'metadata' }) as HTMLAudioElement;
  private audioUrl = '';
  private timer = 0;
  private run = 0; // tăng mỗi lần đổi thuộc tính để bỏ kết quả của lượt tải cũ

  constructor() {
    super();
    this.audio.addEventListener('timeupdate', () => this.markSpoken());
  }

  connectedCallback(): void {
    this.restart();
  }

  disconnectedCallback(): void {
    this.reset();
  }

  attributeChangedCallback(_name: string, before: string | null, after: string | null): void {
    if (this.isConnected && before !== after) this.restart();
  }

  private reset(): void {
    this.run++;
    clearTimeout(this.timer);
    this.audio.pause();
    this.audio.removeAttribute('src');
    if (this.audioUrl) URL.revokeObjectURL(this.audioUrl);
    this.audioUrl = this.error = this.notice = this.editing = '';
    this.data = this.client = null;
    this.busy = this.confirmed = this.talkOpen = false;
  }

  private restart(): void {
    this.reset();
    const id = this.getAttribute('analysis-id');
    const tokenUrl = this.getAttribute('token-url');
    if (!id || !tokenUrl) {
      // Web chủ thường gán analysis-id sau khi người dùng chọn cuộc gọi, đó không phải lỗi.
      this.error = tokenUrl ? 'Chưa chọn cuộc gọi.' : 'Thiếu thuộc tính token-url.';
      this.render();
      return;
    }
    const base = this.getAttribute('api-base') || `${scriptOrigin}/api/v1`;
    this.client = new InsightClient(id, tokenUrl, base.replace(/\/+$/, ''));
    this.render();
    void this.load();
  }

  private async load(): Promise<void> {
    const run = this.run;
    try {
      const data = await this.client!.get();
      if (run !== this.run) return;
      this.data = data;
      this.error = '';
      if (data.status === 'pending' || data.status === 'processing') this.timer = window.setTimeout(() => void this.load(), POLL_MS);
    } catch (e) {
      if (run !== this.run) return;
      this.error = e instanceof WidgetError ? e.message : 'Không hiện được kết quả phân tích.';
    }
    this.render();
  }

  private async save(patch: ReviewPatch): Promise<boolean> {
    if (this.busy) return false;
    const run = this.run;
    this.busy = true;
    this.notice = '';
    this.render();
    try {
      const data = await this.client!.review(patch);
      if (run !== this.run) return false;
      this.data = data;
      this.editing = '';
      return true;
    } catch (e) {
      if (run === this.run) this.notice = e instanceof WidgetError ? e.message : 'Chưa lưu được, vui lòng thử lại.';
      return false;
    } finally {
      if (run === this.run) {
        this.busy = false;
        this.render();
      }
    }
  }

  // Báo web chủ rằng người dùng đồng ý với kết quả; web chủ tự quyết định lưu vào đâu. Giá trị AI chưa chắc
  // phải được xem từng cái trước, không có nút duyệt hàng loạt.
  private confirm(): void {
    this.confirmed = true;
    this.render();
    this.dispatchEvent(new CustomEvent('insightConfirmed', { bubbles: true, composed: true, detail: structuredClone(this.data) }));
  }

  private async play(at?: number): Promise<void> {
    const run = this.run;
    try {
      if (!this.audioUrl) {
        const blob = await this.client!.audio();
        if (run !== this.run) return;
        this.audioUrl = URL.createObjectURL(blob);
        this.audio.src = this.audioUrl;
        this.render();
      }
      if (at !== undefined) this.audio.currentTime = at;
      await this.audio.play();
    } catch (e) {
      if (run !== this.run || !(e instanceof WidgetError)) return; // trình duyệt chặn tự phát: người dùng bấm nút trên thanh phát
      this.notice = 'Không mở được ghi âm.';
      this.render();
    }
  }

  private markSpoken(): void {
    const t = this.audio.currentTime;
    const now = this.data?.segments.filter((s) => s.start <= t + 0.05 && t <= s.end).at(-1)?.id;
    this.root.querySelectorAll<HTMLElement>('[data-seg]').forEach((b) => b.classList.toggle('on', b.dataset.seg === now));
  }

  // --- hiển thị ---

  private proof(ids: string[]): HTMLElement[] {
    return ids.flatMap((id) => {
      const s = this.data!.segments.find((x) => x.id === id);
      if (!s) return [];
      const title = `${speaker(s.speaker)}: ${s.text}`;
      if (!this.data!.has_audio) return [h('span', { class: 'tag', title }, clock(s.start))];
      return [h('button', { type: 'button', class: 'time', title, 'aria-label': `Nghe tại ${clock(s.start)}`, click: () => void this.play(s.start) }, clock(s.start))];
    });
  }

  private entity(e: Entity): HTMLElement {
    const label = h('div', { class: 'muted' }, entityType(e.type));
    if (this.editing === e.id) {
      const input = h('input', { name: 'value', 'aria-label': entityType(e.type), placeholder: e.type === 'datetime' ? '2026-01-31T14:30' : '' }) as HTMLInputElement;
      input.value = e.value.includes('*') ? '' : e.value;
      const submit = (ev: Event) => {
        ev.preventDefault();
        void this.save({ entities: [{ id: e.id, value: input.value }] });
      };
      return h('li', {}, label, h('form', { submit }, input, h('button', { class: 'primary', disabled: this.busy }, 'Lưu'), h('button', { type: 'button', click: () => this.edit('') }, 'Hủy')));
    }
    const review = e.status === 'needs_review';
    return h(
      'li',
      { class: 'row' },
      h(
        'div',
        {},
        label,
        h('div', { class: 'value' }, valueText(e.type, e.value, e.unit)),
        !!e.original_value && h('div', { class: 'muted' }, `AI ghi nhận: ${valueText(e.type, e.original_value, e.unit)}`),
        review && !!e.reason && h('div', { class: 'warn' }, e.reason),
        this.proof(e.evidence)
      ),
      h('div', { class: 'actions' }, h('span', { class: review ? 'tag review' : 'tag' }, entityStatus(e.status)), this.client!.canEdit && review && h('button', { type: 'button', disabled: this.busy, click: () => void this.save({ entities: [{ id: e.id }] }) }, 'Đúng'), this.client!.canEdit && h('button', { type: 'button', disabled: this.busy, click: () => this.edit(e.id) }, 'Sửa'))
    );
  }

  private edit(id: string): void {
    this.editing = id;
    this.notice = '';
    this.render();
    this.root.querySelector('input')?.focus();
  }

  private body(): (HTMLElement | false)[] {
    const d = this.data;
    if (this.error) return [h('section', { role: 'alert' }, h('p', {}, this.error), !!this.client && h('button', { type: 'button', click: () => this.restart() }, 'Thử lại'))];
    if (!d) return [h('section', { role: 'status', class: 'muted' }, 'Đang tải kết quả phân tích...')];
    if (d.status === 'failed') return [h('section', { role: 'alert' }, 'Cuộc gọi này chưa phân tích được.')];
    if (d.status !== 'done') return [h('section', { role: 'status', class: 'muted' }, 'AI đang phân tích cuộc gọi, kết quả sẽ tự hiện khi xong.')];

    const fields = Object.values(d.fields).filter((f) => f.value);
    const waiting = d.entities.filter((e) => e.status === 'needs_review').length;
    const talk = h(
      'details',
      { open: this.talkOpen, toggle: (e) => (this.talkOpen = (e.target as HTMLDetailsElement).open) },
      h('summary', {}, `Nội dung hội thoại (${d.segments.length} câu)`),
      h('div', { class: 'talk' }, d.segments.map((s) =>
        h('button', { type: 'button', 'data-seg': s.id, disabled: !d.has_audio, click: () => void this.play(s.start) }, h('span', { class: 'muted' }, `${speaker(s.speaker)} ${clock(s.start)}${s.low_confidence ? ' (nghe chưa rõ)' : ''}`), h('div', {}, s.text))
      ))
    );
    return [
      d.alerts.length > 0 && h('section', { class: 'alert' }, h('h3', {}, 'Cần chú ý'), h('ul', {}, d.alerts.map((a) => h('li', {}, h('b', {}, a.label), `: ${a.reason} `, this.proof(a.evidence))))),
      h(
        'section',
        {},
        h('h3', {}, 'Tóm tắt'),
        !!d.customer_intent && h('p', {}, h('b', {}, 'Khách cần: '), d.customer_intent),
        d.summary.length ? d.summary.map((s) => h('p', {}, `${s.text} `, this.proof(s.evidence), !!s.needs_review && h('span', { class: 'warn' }, 'Có con số không khớp hội thoại'))) : h('p', { class: 'muted' }, 'Cuộc gọi không đủ nội dung để tóm tắt.'),
        !!d.sentiment && h('p', { class: 'muted' }, [sentiment(d.sentiment), ...d.topics].join(', '))
      ),
      d.action_items.length > 0 && h('section', {}, h('h3', {}, 'Việc cần làm'), h('ul', {}, d.action_items.map((a) => h('li', {}, `${a.text} `, h('span', { class: 'muted' }, [a.owner && `${speaker(a.owner)} làm`, a.due && `hạn ${dateText(a.due)}`].filter(Boolean).join(', '), ' '), this.proof(a.evidence))))),
      fields.length > 0 && h('section', {}, h('h3', {}, 'Thông tin'), h('ul', {}, fields.map((f) => h('li', {}, h('span', { class: 'muted' }, `${f.label}: `), `${f.value} `, this.proof(f.evidence))))),
      d.entities.length > 0 && h('section', {}, h('h3', {}, 'Dữ liệu quan trọng'), h('ul', {}, d.entities.map((e) => this.entity(e)))),
      d.scorecard.length > 0 &&
        h(
          'section',
          {},
          h('h3', {}, `Đánh giá: ${d.score === null ? 'chưa đủ dữ liệu' : `${d.score}/10`}`),
          h('p', { class: 'muted' }, 'Điểm do AI chấm, chỉ để tham khảo.'),
          h('ul', {}, d.scorecard.map((c) => h('li', { class: 'row' }, h('div', {}, c.label, ' ', this.proof(c.evidence), h('div', { class: 'muted' }, c.reason)), h('span', { class: 'tag' }, result(c.result)))))
        ),
      (d.has_audio || d.segments.length > 0) && h('section', {}, d.has_audio && (this.audioUrl ? this.audio : h('p', {}, h('button', { type: 'button', click: () => void this.play() }, 'Nghe lại cuộc gọi'))), d.segments.length > 0 && talk),
      (this.client!.canEdit || !!this.notice) &&
        h(
          'section',
          { class: 'actions' },
          !!this.notice && h('span', { class: 'warn', role: 'alert' }, this.notice),
          this.client!.canEdit && !this.notice && h('span', { class: 'muted', role: 'status' }, this.confirmed ? 'Đã xác nhận.' : waiting ? `Còn ${waiting} giá trị cần xem trước khi xác nhận` : ''),
          this.client!.canEdit && h('button', { type: 'button', class: 'primary', disabled: this.busy || !!this.editing || waiting > 0, click: () => this.confirm() }, 'Xác nhận kết quả')
        ),
    ];
  }

  private render(): void {
    const playing = !this.audio.paused; // gỡ thẻ audio ra khỏi trang sẽ làm nó dừng
    const scroll = this.root.querySelector('.talk')?.scrollTop ?? 0;
    this.root.replaceChildren(h('style', {}, styles), h('div', { class: 'box' }, this.body()));
    const talk = this.root.querySelector('.talk');
    if (talk) talk.scrollTop = scroll;
    if (playing && this.audio.isConnected) void this.audio.play().catch(() => undefined);
  }
}
