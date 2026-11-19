import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { useQuery, useQueryClient, type UseQueryResult } from '@tanstack/react-query';
import {
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  Info,
  LoaderCircle,
  Search as SearchIcon,
  Trash2,
  X,
  type LucideIcon,
} from 'lucide-react';
import { api, date, today } from './api';

const ToastContext = createContext<(text: string, error?: boolean) => void>(() => {});
export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<{ text: string; error: boolean } | null>(null);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 5000);
    return () => clearTimeout(t);
  }, [toast]);
  return (
    <ToastContext.Provider value={(text, error = false) => setToast({ text, error })}>
      {children}
      {toast && (
        <div
          role={toast.error ? 'alert' : 'status'}
          className={'toast ' + (toast.error ? 'toast-error' : '')}
        >
          <span>{toast.error ? <Info size={19} /> : <Check size={19} />}</span>
          {toast.text}
          <button aria-label="Đóng thông báo" onClick={() => setToast(null)}>
            <X size={16} />
          </button>
        </div>
      )}
    </ToastContext.Provider>
  );
}
export const useToast = () => useContext(ToastContext);
export function useData(path: string, enabled = true): UseQueryResult<any, Error> {
  return useQuery({ queryKey: [path], queryFn: () => api(path), enabled });
}
export function useAction() {
  const cache = useQueryClient();
  const toast = useToast();
  const [pending, setPending] = useState(false);
  async function run(fn: () => Promise<unknown>, message = 'Đã lưu thay đổi.') {
    if (pending) return false;
    setPending(true);
    try {
      await fn();
      await cache.invalidateQueries();
      toast(message);
      return true;
    } catch (e) {
      toast((e as Error).message, true);
      return false;
    } finally {
      setPending(false);
    }
  }
  return { run, pending };
}
export function QueryState({
  query,
  children,
}: {
  query: UseQueryResult<any, Error>;
  children: ReactNode;
}) {
  if (query.isPending)
    return (
      <div className="loading" role="status">
        <LoaderCircle className="spin" />
        Đang tải dữ liệu…
      </div>
    );
  if (query.isError)
    return (
      <div className="empty error" role="alert">
        <Info />
        <h3>Không tải được dữ liệu</h3>
        <p>{query.error.message}</p>
        <button className="btn" onClick={() => query.refetch()}>
          Thử lại
        </button>
      </div>
    );
  return <>{children}</>;
}
export function Empty({ text = 'Chưa có dữ liệu.', hint }: { text?: string; hint?: string }) {
  return (
    <div className="empty">
      <Info size={27} />
      <h3>{text}</h3>
      {hint && <p>{hint}</p>}
    </div>
  );
}
export function PageHeading({
  title,
  description,
  children,
  showDate = false,
}: {
  title: string;
  description: string;
  children?: ReactNode;
  showDate?: boolean;
}) {
  return (
    <div className="page-heading">
      <div>
        <h1>{title}</h1>
        <p>{description}</p>
      </div>
      <div className="heading-actions">
        {showDate && (
          <span className="date-chip">
            <CalendarDays size={16} />
            {date(today())}
          </span>
        )}
        {children}
      </div>
    </div>
  );
}
export function Stat({
  label,
  value,
  detail,
  icon: Icon,
  tone = 'blue',
}: {
  label: string;
  value: ReactNode;
  detail?: ReactNode;
  icon: LucideIcon;
  tone?: string;
}) {
  return (
    <div className={'stat stat-' + tone}>
      <span className="stat-icon">
        <Icon size={24} />
      </span>
      <div>
        <span className="stat-label">{label}</span>
        <strong>{value}</strong>
        {detail && <small>{detail}</small>}
      </div>
    </div>
  );
}
export function Badge({ state, children }: { state: string; children?: ReactNode }) {
  const labels: Record<string, string> = {
    normal: 'Đang mượn',
    near: 'Gần hết hạn',
    overdue: 'Quá hạn',
    returned: 'Đã trả',
    planned: 'Chưa mở',
    open: 'Đang mở',
    closed: 'Đã đóng',
    present: 'Đã điểm danh',
    absent: 'Chưa điểm danh',
    pending: 'Chờ duyệt',
    approved: 'Đã duyệt',
    rejected: 'Từ chối',
  };
  return <span className={'badge badge-' + state}>{children || labels[state] || state}</span>;
}
export function Search({
  value,
  onChange,
  placeholder,
  onSubmit,
}: {
  value: string;
  onChange: (s: string) => void;
  placeholder: string;
  onSubmit?: () => void;
}) {
  return (
    <div className="search">
      <SearchIcon size={17} />
      <input
        aria-label={placeholder}
        placeholder={placeholder}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && onSubmit) {
            e.preventDefault();
            onSubmit();
          }
        }}
      />
      {value && (
        <button aria-label="Xóa tìm kiếm" onClick={() => onChange('')}>
          <X size={14} />
        </button>
      )}
    </div>
  );
}
export function Notice({ children }: { children: ReactNode }) {
  return (
    <p className="notice">
      <Info size={15} />
      {children}
    </p>
  );
}
export function Cover({
  src,
  title,
  className = '',
}: {
  src: string;
  title: string;
  className?: string;
}) {
  return (
    <img
      className={'cover ' + className}
      src={src}
      alt={'Bìa ' + title}
      onError={(e) => {
        e.currentTarget.onerror = null;
        e.currentTarget.src = '/assets/fallback-cover.svg';
      }}
    />
  );
}
export function Pagination({
  total,
  page,
  pageSize,
  onChange,
}: {
  total: number;
  page: number;
  pageSize: number;
  onChange: (page: number) => void;
}) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const p = Math.min(page, pages);
  return (
    <div className="pagination">
      <span>
        {total
          ? `Hiển thị ${(p - 1) * pageSize + 1}–${Math.min(p * pageSize, total)} trong ${total} kết quả`
          : 'Không có kết quả'}
      </span>
      <div>
        <button aria-label="Trang trước" disabled={p <= 1} onClick={() => onChange(p - 1)}>
          <ChevronLeft size={15} />
        </button>
        {Array.from({ length: pages }, (_, i) => i + 1)
          .filter((n) => n === 1 || n === pages || Math.abs(n - p) <= 1)
          .map((n, i, arr) => (
            <span className="page-part" key={n}>
              {i > 0 && n - arr[i - 1] > 1 && <span>…</span>}
              <button
                aria-label={'Trang ' + n}
                aria-current={n === p ? 'page' : undefined}
                className={n === p ? 'selected' : ''}
                onClick={() => onChange(n)}
              >
                {n}
              </button>
            </span>
          ))}
        <button aria-label="Trang sau" disabled={p >= pages} onClick={() => onChange(p + 1)}>
          <ChevronRight size={15} />
        </button>
      </div>
    </div>
  );
}
export function Paged({
  rows,
  size = 6,
  children,
}: {
  rows: any[];
  size?: number;
  children: (rows: any[]) => ReactNode;
}) {
  const [page, setPage] = useState(1);
  const p = Math.min(page, Math.max(1, Math.ceil(rows.length / size)));
  return (
    <>
      {rows.length ? (
        children(rows.slice((p - 1) * size, p * size))
      ) : (
        <Empty text="Không có kết quả phù hợp." />
      )}
      <Pagination total={rows.length} page={p} pageSize={size} onChange={setPage} />
    </>
  );
}
export type Column = { label: string; render: (row: any, index: number) => ReactNode };
export function Table({
  rows,
  columns,
  size = 6,
}: {
  rows: any[];
  columns: Column[];
  size?: number;
}) {
  return (
    <Paged rows={rows} size={size}>
      {(items) => (
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                {columns.map((c, i) => (
                  <th key={i}>{c.label}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {items.map((r, i) => (
                <tr key={r.id || r.code || i}>
                  {columns.map((c, j) => (
                    <td key={j}>{c.render(r, i)}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Paged>
  );
}
export function Modal({
  title,
  onClose,
  children,
  wide = false,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
  wide?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    const node = ref.current;
    const elements = () =>
      Array.from(
        node?.querySelectorAll<HTMLElement>(
          'button:not(:disabled),input:not(:disabled),select,textarea,a[href]',
        ) || [],
      );
    elements()[0]?.focus();
    const listener = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'Tab') {
        const list = elements();
        if (e.shiftKey && document.activeElement === list[0]) {
          e.preventDefault();
          list.at(-1)?.focus();
        } else if (!e.shiftKey && document.activeElement === list.at(-1)) {
          e.preventDefault();
          list[0]?.focus();
        }
      }
    };
    document.addEventListener('keydown', listener);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', listener);
      document.body.style.overflow = overflow;
      before?.focus();
    };
  }, [onClose]);
  return (
    <div
      className="modal-backdrop"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={'modal ' + (wide ? 'modal-wide' : '')}
      >
        <div className="modal-header">
          <h2>{title}</h2>
          <button aria-label="Đóng" onClick={onClose}>
            <X size={20} />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
export type FieldDef = {
  name: string;
  label: string;
  type?: string;
  required?: boolean;
  readOnly?: boolean;
  options?: { value: string; label: string }[];
  min?: string | number;
  max?: string | number;
  full?: boolean;
};
type DeleteConfig = { label: string; description: string; onConfirm: () => Promise<unknown> };
export function DeleteConfirmation({
  title,
  description,
  onConfirm,
  onCancel,
  onDeleted,
}: {
  title: string;
  description: string;
  onConfirm: () => Promise<unknown>;
  onCancel: () => void;
  onDeleted: () => void;
}) {
  const { run, pending } = useAction();
  const [error, setError] = useState('');
  return (
    <Modal
      title={title}
      onClose={() => {
        if (!pending) onCancel();
      }}
    >
      <p>{description}</p>
      <Notice>Lịch sử mượn/trả và điểm danh đã có vẫn được giữ lại.</Notice>
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      <div className="form-actions">
        <button type="button" className="btn secondary" disabled={pending} onClick={onCancel}>
          Hủy
        </button>
        <button
          type="button"
          className="btn danger"
          disabled={pending}
          onClick={async () => {
            setError('');
            const ok = await run(async () => {
              try {
                return await onConfirm();
              } catch (err) {
                setError((err as Error).message);
                throw err;
              }
            }, 'Đã xóa khỏi danh sách quản lý.');
            if (ok) onDeleted();
          }}
        >
          <Trash2 size={16} />
          {pending ? 'Đang xóa…' : 'Xác nhận xóa'}
        </button>
      </div>
    </Modal>
  );
}
export function EntityForm({
  title,
  fields,
  initial,
  onClose,
  onSave,
  children,
  deletion,
}: {
  title: string;
  fields: FieldDef[];
  initial: any;
  onClose: () => void;
  onSave: (d: any) => Promise<unknown>;
  children?: ReactNode;
  deletion?: DeleteConfig;
}) {
  const [values, setValues] = useState<any>(initial);
  const [error, setError] = useState('');
  const { run, pending } = useAction();
  const [confirmDelete, setConfirmDelete] = useState(false);
  if (confirmDelete && deletion)
    return (
      <DeleteConfirmation
        title={'Xác nhận ' + deletion.label.toLowerCase()}
        description={deletion.description}
        onConfirm={deletion.onConfirm}
        onCancel={() => setConfirmDelete(false)}
        onDeleted={onClose}
      />
    );
  return (
    <Modal title={title} onClose={onClose} wide>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          setError('');
          const data = { ...values };
          for (const f of fields) if (f.type === 'number') data[f.name] = Number(data[f.name]);
          const ok = await run(async () => {
            try {
              return await onSave(data);
            } catch (err) {
              setError((err as Error).message);
              throw err;
            }
          });
          if (ok) onClose();
        }}
      >
        <div className="form-grid">
          {fields.map((f) => (
            <label className={f.full ? 'full' : ''} key={f.name}>
              <span>
                {f.label}
                {f.required && <b className="required"> *</b>}
              </span>
              {f.options ? (
                <select
                  value={values[f.name] ?? ''}
                  required={f.required}
                  onChange={(e) => setValues({ ...values, [f.name]: e.target.value })}
                >
                  {f.options.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </select>
              ) : f.type === 'textarea' ? (
                <textarea
                  value={values[f.name] ?? ''}
                  onChange={(e) => setValues({ ...values, [f.name]: e.target.value })}
                />
              ) : (
                <input
                  type={f.type || 'text'}
                  value={values[f.name] ?? ''}
                  required={f.required}
                  readOnly={f.readOnly}
                  min={f.min}
                  max={f.max}
                  onChange={(e) => setValues({ ...values, [f.name]: e.target.value })}
                />
              )}
            </label>
          ))}
        </div>
        {children}
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
        <div className="form-actions">
          {deletion && (
            <button
              type="button"
              className="btn danger delete-button"
              disabled={pending}
              onClick={() => setConfirmDelete(true)}
            >
              <Trash2 size={16} />
              {deletion.label}
            </button>
          )}
          <button type="button" className="btn secondary" disabled={pending} onClick={onClose}>
            Hủy
          </button>
          <button className="btn" disabled={pending}>
            {pending ? 'Đang lưu…' : 'Lưu thay đổi'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
export function Action({
  label,
  run: fn,
  message,
  confirm,
  tone = 'secondary',
  icon: Icon,
  disabled = false,
}: {
  label: string;
  run: () => Promise<unknown>;
  message?: string;
  confirm?: string;
  tone?: string;
  icon?: LucideIcon;
  disabled?: boolean;
}) {
  const action = useAction();
  const [open, setOpen] = useState(false);
  const execute = async () => {
    if (await action.run(fn, message)) setOpen(false);
  };
  return (
    <>
      <button
        className={'btn small ' + tone}
        disabled={disabled || action.pending}
        onClick={() => (confirm ? setOpen(true) : execute())}
      >
        {Icon && <Icon size={14} />} {action.pending ? 'Đang xử lý…' : label}
      </button>
      {open && (
        <Modal title="Xác nhận thao tác" onClose={() => !action.pending && setOpen(false)}>
          <p>{confirm}</p>
          <div className="form-actions">
            <button
              className="btn secondary"
              disabled={action.pending}
              onClick={() => setOpen(false)}
            >
              Hủy
            </button>
            <button
              className={'btn ' + (tone === 'danger' ? 'danger' : '')}
              disabled={action.pending}
              onClick={execute}
            >
              {action.pending ? 'Đang xử lý…' : 'Xác nhận'}
            </button>
          </div>
        </Modal>
      )}
    </>
  );
}
