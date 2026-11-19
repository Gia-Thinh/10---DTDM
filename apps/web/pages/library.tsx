import { useState } from 'react';
import {
  BookOpen,
  CalendarDays,
  CircleAlert,
  Clock3,
  CornerDownLeft,
  LibraryBig,
  Pencil,
  Plus,
  Search as SearchIcon,
  Trash2,
} from 'lucide-react';
import { api, date, fileData, matches, offsetDate, today } from '../api';
import {
  Action,
  Badge,
  Cover,
  DeleteConfirmation,
  EntityForm,
  Modal,
  Notice,
  Paged,
  PageHeading,
  QueryState,
  Search,
  Stat,
  Table,
  useAction,
  useData,
  useToast,
} from '../common';

function BookForm({ book, onClose }: { book: any; onClose: () => void }) {
  const [d, setD] = useState({
    code: '',
    title: '',
    author: '',
    publisher: '',
    category: '',
    total: 1,
    description: '',
    cover: '/assets/fallback-cover.svg',
    ...book,
  });
  const [uploading, setUploading] = useState(false);
  const action = useAction();
  const toast = useToast();
  const [confirmDelete, setConfirmDelete] = useState(false);
  if (confirmDelete && book.id)
    return (
      <DeleteConfirmation
        title="Xác nhận xóa sách"
        description={`Xóa “${book.title}” (${book.code}) và các bản sách khỏi danh sách quản lý và thư viện?`}
        onConfirm={() => api('/books/' + book.id, 'DELETE')}
        onCancel={() => setConfirmDelete(false)}
        onDeleted={onClose}
      />
    );
  return (
    <Modal title={book.id ? 'Chỉnh sửa sách' : 'Thêm sách mới'} onClose={onClose} wide>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          if (
            await action.run(() =>
              api(book.id ? '/books/' + book.id : '/books', book.id ? 'PATCH' : 'POST', {
                ...d,
                total: Number(d.total),
              }),
            )
          )
            onClose();
        }}
      >
        <div className="book-form-cover">
          <Cover src={d.cover} title={d.title || 'Sách mới'} />
          <div>
            <label className="btn secondary file-button">
              {uploading ? 'Đang tải ảnh…' : 'Chọn ảnh bìa'}
              <input
                type="file"
                accept="image/png,image/jpeg"
                disabled={uploading}
                onChange={async (e) => {
                  const f = e.target.files?.[0];
                  if (!f) return;
                  setUploading(true);
                  try {
                    const result = await api('/uploads', 'POST', { image: await fileData(f) });
                    setD({ ...d, cover: result.url });
                  } catch (err) {
                    toast((err as Error).message, true);
                  } finally {
                    setUploading(false);
                  }
                }}
              />
            </label>
            <p className="muted">JPG hoặc PNG, tối đa 5 MB</p>
          </div>
        </div>
        <div className="form-grid">
          {[
            ['code', 'Mã sách'],
            ['title', 'Tên sách'],
            ['author', 'Tác giả'],
            ['publisher', 'Nhà xuất bản'],
            ['category', 'Thể loại / tag'],
            ['total', 'Tổng số bản'],
          ].map(([name, label]) => (
            <label key={name}>
              <span>
                {label} <b className="required">*</b>
              </span>
              <input
                required
                type={name === 'total' ? 'number' : 'text'}
                min={name === 'total' ? 0 : undefined}
                max={name === 'total' ? 1000 : undefined}
                value={d[name]}
                onChange={(e) => setD({ ...d, [name]: e.target.value })}
              />
            </label>
          ))}
          <label className="full">
            <span>Giới thiệu sách</span>
            <textarea
              value={d.description}
              onChange={(e) => setD({ ...d, description: e.target.value })}
            />
          </label>
        </div>
        <Notice>Không thể giảm tổng số bản xuống thấp hơn số bản đang được mượn.</Notice>
        <div className="form-actions">
          {book.id && (
            <button
              type="button"
              className="btn danger delete-button"
              disabled={action.pending || uploading}
              onClick={() => setConfirmDelete(true)}
            >
              <Trash2 size={16} />
              Xóa sách
            </button>
          )}
          <button
            type="button"
            className="btn secondary"
            disabled={action.pending}
            onClick={onClose}
          >
            Hủy
          </button>
          <button className="btn" disabled={action.pending || uploading}>
            {action.pending ? 'Đang lưu…' : 'Lưu sách'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
export function BooksPage({ admin = false }: { admin?: boolean }) {
  const q = useData('/books');
  const books = q.data || [];
  const [draft, setDraft] = useState('');
  const [search, setSearch] = useState(''),
    [category, setCategory] = useState(''),
    [author, setAuthor] = useState(''),
    [availability, setAvailability] = useState('');
  const [view, setView] = useState<any>(null),
    [edit, setEdit] = useState<any>(null);
  const categories = Array.from(
    new Set<string>(books.flatMap((b: any) => b.category.split(',').map((c: string) => c.trim()))),
  );
  const authors = Array.from(new Set<string>(books.map((b: any) => b.author)));
  const rows = books.filter(
    (b: any) =>
      matches(b.title + ' ' + b.author + ' ' + b.code + ' ' + b.category, search) &&
      (!category || b.category.includes(category)) &&
      (!author || b.author === author) &&
      (!availability || (availability === 'available' ? b.available > 0 : b.available === 0)),
  );
  return (
    <>
      <PageHeading
        title={admin ? 'Quản lý sách' : 'Khám phá thư viện'}
        description={
          admin
            ? `${books.length} đầu sách • ${books.reduce((n: number, b: any) => n + b.total, 0)} bản sách`
            : 'Tìm cuốn sách bạn muốn đọc hôm nay'
        }
      >
        {admin && (
          <button className="btn" onClick={() => setEdit({})}>
            <Plus size={17} />
            Thêm sách
          </button>
        )}
      </PageHeading>
      <QueryState query={q}>
        <section className={admin ? 'books-panel' : 'catalog-panel'}>
          <div className={'filters ' + (!admin ? 'catalog-search' : '')}>
            <Search
              value={admin ? search : draft}
              onChange={
                admin
                  ? setSearch
                  : (value) => {
                      setDraft(value);
                      if (!value) setSearch('');
                    }
              }
              onSubmit={admin ? undefined : () => setSearch(draft.trim())}
              placeholder={
                admin
                  ? 'Tìm tên sách, tác giả hoặc mã sách'
                  : 'Tìm theo tên sách, tác giả hoặc thể loại'
              }
            />
            {!admin && (
              <button className="btn" onClick={() => setSearch(draft.trim())}>
                <SearchIcon size={16} />
                Tìm kiếm
              </button>
            )}
            {admin && (
              <>
                <select
                  aria-label="Thể loại"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                >
                  <option value="">Thể loại</option>
                  {categories.map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
                <select
                  aria-label="Tình trạng sách"
                  value={availability}
                  onChange={(e) => setAvailability(e.target.value)}
                >
                  <option value="">Tình trạng sách</option>
                  <option value="available">Còn sách</option>
                  <option value="empty">Đã hết sách</option>
                </select>
              </>
            )}
          </div>
          {!admin && (
            <div className="filters catalog-filters">
              <select
                aria-label="Thể loại"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
              >
                <option value="">Thể loại</option>
                {categories.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
              <select
                aria-label="Tác giả"
                value={author}
                onChange={(e) => setAuthor(e.target.value)}
              >
                <option value="">Tác giả</option>
                {authors.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
              <select
                aria-label="Tình trạng sách"
                value={availability}
                onChange={(e) => setAvailability(e.target.value)}
              >
                <option value="">Tình trạng sách</option>
                <option value="available">Còn sách</option>
                <option value="empty">Đã hết sách</option>
              </select>
            </div>
          )}
          <Paged rows={rows} size={admin ? 3 : 8}>
            {(items) =>
              admin ? (
                <div className="book-list">
                  {items.map((b) => (
                    <article className="book-row" key={b.id}>
                      <Cover src={b.cover} title={b.title} />
                      <div className="book-info">
                        <h2>{b.title}</h2>
                        <p>
                          <span>Tác giả:</span> {b.author}
                        </p>
                        <p>
                          <span>Mã sách:</span> {b.code}
                        </p>
                        <p>
                          <span>Nhà xuất bản:</span> {b.publisher || '—'}
                        </p>
                        <div className="tags">
                          {b.category.split(',').map((c: string) => (
                            <span className="tag" key={c}>
                              {c.trim()}
                            </span>
                          ))}
                        </div>
                      </div>
                      <div className="inventory">
                        <p>
                          <BookOpen size={16} />
                          Tổng số: <b>{b.total}</b>
                        </p>
                        <p>
                          <LibraryBig size={16} />
                          Còn lại: <b className="text-blue">{b.available}</b>
                        </p>
                        <p>
                          <BookOpen size={16} />
                          Đang mượn: <b className="text-red">{b.borrowed}</b>
                        </p>
                      </div>
                      <div className="book-actions">
                        <button className="btn secondary small" onClick={() => setView(b)}>
                          Chi tiết
                        </button>
                        <button className="btn tint small" onClick={() => setEdit(b)}>
                          <Pencil size={14} />
                          Chỉnh sửa
                        </button>
                      </div>
                    </article>
                  ))}
                </div>
              ) : (
                <div className="book-grid">
                  {items.map((b) => (
                    <article className="book-card" key={b.id}>
                      <div className="book-art">
                        <Cover src={b.cover} title={b.title} />
                      </div>
                      <div className="book-card-info">
                        <h2 title={b.title}>{b.title}</h2>
                        <p>{b.author}</p>
                        <div className="tags">
                          {b.category
                            .split(',')
                            .slice(0, 1)
                            .map((c: string) => (
                              <span className="tag" key={c}>
                                {c.trim()}
                              </span>
                            ))}
                        </div>
                        <div className="book-card-bottom">
                          <span className={b.available ? 'text-blue' : 'muted'}>
                            <LibraryBig size={13} />
                            {b.available ? `Còn ${b.available} bản` : 'Đã hết sách'}
                          </span>
                          <button className="btn secondary tiny" onClick={() => setView(b)}>
                            Xem chi tiết
                          </button>
                        </div>
                      </div>
                    </article>
                  ))}
                </div>
              )
            }
          </Paged>
          {!admin && <Notice>Bạn đọc mượn và trả sách trực tiếp tại thư viện.</Notice>}
        </section>
      </QueryState>
      {edit && <BookForm book={edit} onClose={() => setEdit(null)} />}{' '}
      {view && (
        <Modal title="Chi tiết sách" onClose={() => setView(null)} wide>
          <div className="book-detail">
            <Cover src={view.cover} title={view.title} />
            <div>
              <h2>{view.title}</h2>
              <p>{view.author}</p>
              <div className="tags">
                {view.category.split(',').map((c: string) => (
                  <span className="tag" key={c}>
                    {c}
                  </span>
                ))}
              </div>
              <dl className="detail-list">
                <div>
                  <dt>Mã sách</dt>
                  <dd>{view.code}</dd>
                </div>
                <div>
                  <dt>Nhà xuất bản</dt>
                  <dd>{view.publisher || '—'}</dd>
                </div>
                <div>
                  <dt>Số bản</dt>
                  <dd>
                    {view.available} còn lại / {view.total} tổng số
                  </dd>
                </div>
              </dl>
            </div>
          </div>
          <p className="book-description">
            {view.description || 'Chưa có giới thiệu cho đầu sách này.'}
          </p>
          {admin && (
            <p className="muted">
              Bản sẵn sàng:{' '}
              {view.copies
                .filter((c: any) => c.available)
                .map((c: any) => c.code)
                .join(', ') || 'Không có'}
            </p>
          )}
          <Notice>Mượn và trả sách trực tiếp tại thư viện.</Notice>
        </Modal>
      )}
    </>
  );
}
function LoanForm({ onClose }: { onClose: () => void }) {
  const uq = useData('/users'),
    bq = useData('/books');
  const [user, setUser] = useState(''),
    [book, setBook] = useState(''),
    [copy, setCopy] = useState(''),
    [borrowed, setBorrowed] = useState(today()),
    [due, setDue] = useState(offsetDate(14));
  const action = useAction();
  const selected = bq.data?.find((b: any) => b.id === book);
  return (
    <Modal title="Tạo phiếu mượn tại quầy" onClose={onClose} wide>
      <QueryState query={uq}>
        <QueryState query={bq}>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (
                await action.run(
                  () =>
                    api('/loans', 'POST', {
                      user_id: user,
                      copy_id: copy,
                      borrowed_on: borrowed,
                      due_on: due,
                    }),
                  'Đã tạo phiếu mượn.',
                )
              )
                onClose();
            }}
          >
            <div className="form-grid">
              <label className="full">
                <span>
                  Sinh viên <b className="required">*</b>
                </span>
                <select required value={user} onChange={(e) => setUser(e.target.value)}>
                  <option value="">Chọn sinh viên</option>
                  {uq.data
                    ?.filter((u: any) => u.active)
                    .map((u: any) => (
                      <option key={u.id} value={u.id}>
                        {u.student_code} — {u.name}
                      </option>
                    ))}
                </select>
              </label>
              <label>
                <span>
                  Đầu sách <b className="required">*</b>
                </span>
                <select
                  required
                  value={book}
                  onChange={(e) => {
                    setBook(e.target.value);
                    setCopy('');
                  }}
                >
                  <option value="">Chọn đầu sách còn bản sẵn sàng</option>
                  {bq.data
                    ?.filter((b: any) => b.available)
                    .map((b: any) => (
                      <option key={b.id} value={b.id}>
                        {b.title} ({b.available} còn lại)
                      </option>
                    ))}
                </select>
              </label>
              <label>
                <span>
                  Bản sách <b className="required">*</b>
                </span>
                <select required value={copy} onChange={(e) => setCopy(e.target.value)}>
                  <option value="">Chọn bản sách</option>
                  {selected?.copies
                    .filter((c: any) => c.available)
                    .map((c: any) => (
                      <option key={c.id} value={c.id}>
                        {c.code}
                      </option>
                    ))}
                </select>
              </label>
              <label>
                <span>Ngày mượn</span>
                <input
                  type="date"
                  required
                  max={today()}
                  value={borrowed}
                  onChange={(e) => setBorrowed(e.target.value)}
                />
              </label>
              <label>
                <span>Hạn trả</span>
                <input
                  type="date"
                  required
                  min={borrowed}
                  value={due}
                  onChange={(e) => setDue(e.target.value)}
                />
              </label>
            </div>
            <div className="form-actions">
              <button type="button" className="btn secondary" onClick={onClose}>
                Hủy
              </button>
              <button className="btn" disabled={action.pending}>
                {action.pending ? 'Đang tạo…' : 'Tạo phiếu mượn'}
              </button>
            </div>
          </form>
        </QueryState>
      </QueryState>
    </Modal>
  );
}
export function LoansPage({ admin = false }: { admin?: boolean }) {
  const q = useData('/loans');
  const all = q.data || [],
    active = all.filter((l: any) => !l.returned_on),
    history = all.filter((l: any) => l.returned_on);
  const [search, setSearch] = useState(''),
    [state, setState] = useState(''),
    [due, setDue] = useState(''),
    [tab, setTab] = useState('loans'),
    [create, setCreate] = useState(false);
  const rows = active.filter(
    (l: any) =>
      matches(l.title + ' ' + l.user_name + ' ' + l.code, search) &&
      (!state || state === l.state) &&
      (!due || l.due_on <= due),
  );
  return (
    <>
      <PageHeading
        title={admin ? 'Sách đang mượn' : 'Sách của tôi'}
        description={
          admin
            ? 'Theo dõi người mượn và thời hạn trả sách'
            : 'Theo dõi sách đang mượn và lịch sử đọc của bạn'
        }
        showDate
      >
        {admin && (
          <button className="btn" onClick={() => setCreate(true)}>
            <Plus size={17} />
            Tạo phiếu mượn
          </button>
        )}
      </PageHeading>
      <QueryState query={q}>
        <div className={'stats ' + (admin ? 'four' : 'three compact')}>
          <Stat
            icon={BookOpen}
            label={admin ? 'Tổng đang mượn' : 'Tổng lượt mượn'}
            value={admin ? active.length : all.length}
          />
          {admin ? (
            <>
              <Stat
                icon={BookOpen}
                label="Đang mượn"
                value={active.filter((l: any) => l.state === 'normal').length}
                tone="green"
              />
              <Stat
                icon={Clock3}
                label="Gần hết hạn"
                value={active.filter((l: any) => l.state === 'near').length}
                tone="amber"
              />
              <Stat
                icon={CircleAlert}
                label="Quá hạn"
                value={active.filter((l: any) => l.state === 'overdue').length}
                tone="red"
              />
            </>
          ) : (
            <>
              <Stat icon={LibraryBig} label="Đang mượn" value={active.length} />
              <Stat icon={BookOpen} label="Đã trả" value={history.length} />
            </>
          )}
        </div>
        {admin ? (
          <>
            <div className="tabs">
              <button className={tab === 'loans' ? 'active' : ''} onClick={() => setTab('loans')}>
                Sách đang mượn
              </button>
              <button
                className={tab === 'renewals' ? 'active' : ''}
                onClick={() => setTab('renewals')}
              >
                Yêu cầu gia hạn
              </button>
            </div>
            {tab === 'loans' ? (
              <section className="panel">
                <div className="filters">
                  <Search
                    value={search}
                    onChange={setSearch}
                    placeholder="Tìm tên sách, người mượn hoặc mã phiếu"
                  />
                  <select
                    value={state}
                    onChange={(e) => setState(e.target.value)}
                    aria-label="Trạng thái mượn"
                  >
                    <option value="">Tất cả trạng thái</option>
                    <option value="normal">Đang mượn</option>
                    <option value="near">Gần hết hạn</option>
                    <option value="overdue">Quá hạn</option>
                  </select>
                  <label className="date-filter">
                    <span>Hạn trả đến</span>
                    <input
                      type="date"
                      aria-label="Hạn trả đến ngày"
                      value={due}
                      onChange={(e) => setDue(e.target.value)}
                    />
                  </label>
                </div>
                <Table
                  rows={rows}
                  columns={[
                    { label: 'Mã phiếu', render: (l) => <b>{l.code}</b> },
                    {
                      label: 'Sách',
                      render: (l) => (
                        <span className="book-cell">
                          <Cover src={l.cover} title={l.title} />
                          <b>{l.title}</b>
                        </span>
                      ),
                    },
                    {
                      label: 'Người mượn',
                      render: (l) => (
                        <div className="two-lines">
                          <span>{l.user_name}</span>
                          <small>{l.student_code}</small>
                        </div>
                      ),
                    },
                    { label: 'Ngày mượn', render: (l) => date(l.borrowed_on) },
                    { label: 'Hạn trả', render: (l) => date(l.due_on) },
                    {
                      label: 'Trạng thái',
                      render: (l) => (
                        <div className="two-lines">
                          <Badge state={l.state} />
                          {l.state !== 'normal' && (
                            <small>
                              {l.days < 0 ? `Quá hạn ${-l.days} ngày` : `Còn ${l.days} ngày`}
                            </small>
                          )}
                        </div>
                      ),
                    },
                    {
                      label: 'Thao tác',
                      render: (l) => (
                        <Action
                          label="Nhận trả"
                          icon={CornerDownLeft}
                          confirm={`Xác nhận đã nhận lại “${l.title}” (${l.copy_code}) từ ${l.user_name}?`}
                          run={() => api(`/loans/${l.id}/return`, 'POST')}
                          message="Đã nhận trả sách và cập nhật tồn kho."
                        />
                      ),
                    },
                  ]}
                />
              </section>
            ) : (
              <RenewalsPanel />
            )}
          </>
        ) : (
          <>
            <h2 className="standalone-title">Sách đang mượn</h2>
            <Paged rows={active} size={3}>
              {(items) => (
                <div className="student-loans">
                  {items.map((l) => (
                    <article className="loan-card" key={l.id}>
                      <Cover src={l.cover} title={l.title} />
                      <div>
                        <h3>{l.title}</h3>
                        <p>{l.author}</p>
                        <p className="loan-date">
                          <CalendarDays size={13} />
                          Ngày mượn: {date(l.borrowed_on)}
                        </p>
                        <p className="loan-date">
                          <CalendarDays size={13} />
                          Hạn trả: {date(l.due_on)}
                        </p>
                        <div className="tags">
                          <Badge state={l.state} />
                          <Badge state={l.state}>
                            {l.days < 0 ? `Quá hạn ${-l.days} ngày` : `Còn ${l.days} ngày`}
                          </Badge>
                        </div>
                        <Action
                          label={
                            l.renewal?.status === 'pending'
                              ? 'Chờ duyệt gia hạn'
                              : 'Yêu cầu gia hạn'
                          }
                          tone=""
                          disabled={l.renewal?.status === 'pending'}
                          confirm={`Gửi yêu cầu gia hạn “${l.title}” để thư viện xem xét?`}
                          run={() => api(`/loans/${l.id}/renewals`, 'POST')}
                          message="Đã gửi yêu cầu gia hạn. Vui lòng chờ thư viện duyệt."
                        />
                        {l.renewal && (
                          <p className="renewal-note">
                            <Badge state={l.renewal.status} />
                            {l.renewal.note && <small>{l.renewal.note}</small>}
                          </p>
                        )}
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </Paged>
            <Notice>
              Yêu cầu gia hạn cần được thư viện duyệt. Mượn và trả sách trực tiếp tại thư viện.
            </Notice>
            <section className="panel history-panel">
              <h2>Lịch sử mượn sách</h2>
              <div className="filters">
                <Search value={search} onChange={setSearch} placeholder="Tìm trong lịch sử mượn" />
              </div>
              <Table
                rows={history.filter((l: any) => matches(l.title + ' ' + l.author, search))}
                size={3}
                columns={[
                  {
                    label: 'Tên sách',
                    render: (l) => (
                      <span className="book-cell">
                        <Cover src={l.cover} title={l.title} />
                        {l.title}
                      </span>
                    ),
                  },
                  { label: 'Ngày mượn', render: (l) => date(l.borrowed_on) },
                  { label: 'Hạn trả', render: (l) => date(l.due_on) },
                  { label: 'Ngày trả', render: (l) => date(l.returned_on) },
                  { label: 'Trạng thái', render: () => <Badge state="returned" /> },
                ]}
              />
            </section>
          </>
        )}
      </QueryState>
      {create && <LoanForm onClose={() => setCreate(false)} />}
    </>
  );
}
function RenewalsPanel() {
  const q = useData('/renewals');
  const [status, setStatus] = useState('pending');
  const [decision, setDecision] = useState<any>(null);
  return (
    <section className="panel">
      <div className="section-heading">
        <h2>Yêu cầu gia hạn</h2>
        <select
          aria-label="Trạng thái gia hạn"
          value={status}
          onChange={(e) => setStatus(e.target.value)}
        >
          <option value="pending">Chờ duyệt</option>
          <option value="approved">Đã duyệt</option>
          <option value="rejected">Từ chối</option>
          <option value="">Tất cả</option>
        </select>
      </div>
      <QueryState query={q}>
        <Table
          rows={(q.data || []).filter((r: any) => !status || r.status === status)}
          columns={[
            {
              label: 'Phiếu / Sách',
              render: (r) => (
                <div className="two-lines">
                  <b>{r.title}</b>
                  <small>{r.loan_code}</small>
                </div>
              ),
            },
            { label: 'Người mượn', render: (r) => r.user_name },
            { label: 'Ngày gửi', render: (r) => date(r.created_at) },
            { label: 'Hạn trả', render: (r) => date(r.due_on) },
            { label: 'Trạng thái', render: (r) => <Badge state={r.status} /> },
            {
              label: 'Thao tác',
              render: (r) =>
                r.status === 'pending' ? (
                  <div className="row-actions">
                    <button
                      className="btn small"
                      onClick={() => setDecision({ ...r, decision: 'approved' })}
                    >
                      Duyệt
                    </button>
                    <button
                      className="btn small danger"
                      onClick={() => setDecision({ ...r, decision: 'rejected' })}
                    >
                      Từ chối
                    </button>
                  </div>
                ) : (
                  <span className="muted">{r.note || 'Đã xử lý'}</span>
                ),
            },
          ]}
        />
      </QueryState>
      {decision && (
        <EntityForm
          title={
            decision.decision === 'approved' ? 'Duyệt yêu cầu gia hạn' : 'Từ chối yêu cầu gia hạn'
          }
          fields={[
            ...(decision.decision === 'approved'
              ? [
                  {
                    name: 'due_on',
                    label: 'Hạn trả mới',
                    type: 'date',
                    required: true,
                    min:
                      offsetDate(1, decision.due_on) > today()
                        ? offsetDate(1, decision.due_on)
                        : today(),
                  },
                ]
              : []),
            { name: 'note', label: 'Ghi chú', type: 'textarea', full: true },
          ]}
          initial={{
            due_on:
              offsetDate(7, decision.due_on) > today()
                ? offsetDate(7, decision.due_on)
                : offsetDate(7),
            note: '',
          }}
          onClose={() => setDecision(null)}
          onSave={(d) =>
            api('/renewals/' + decision.id, 'PATCH', { ...d, status: decision.decision })
          }
        />
      )}
    </section>
  );
}
