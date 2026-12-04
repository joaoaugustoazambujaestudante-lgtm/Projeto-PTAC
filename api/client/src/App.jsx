import { useEffect, useState } from 'react';

const apiUrl = (import.meta.env.VITE_API_URL || 'http://localhost:3000').replace(/\/$/, '');
const usersUrl = `${apiUrl}/api/v2/users`;

async function getResponseData(response) {
  const payload = await response.json();
  if (response.ok) return payload;

  const fieldErrors = Object.values(payload.erro || {}).flat();
  throw new Error(payload.detalhe || fieldErrors.join(' ') || 'Não foi possível concluir a solicitação.');
}

export default function App() {
  const [users, setUsers] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [listError, setListError] = useState('');
  const [formError, setFormError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [reloadCounter, setReloadCounter] = useState(0);
  const [form, setForm] = useState({ nome: '', email: '' });

  useEffect(() => {
    const controller = new AbortController();

    async function loadUsers() {
      setIsLoading(true);
      setListError('');
      try {
        const response = await fetch(`${usersUrl}?limit=100`, { signal: controller.signal });
        const payload = await getResponseData(response);
        setUsers(payload.data);
      } catch (error) {
        if (!controller.signal.aborted) setListError(error.message);
      } finally {
        if (!controller.signal.aborted) setIsLoading(false);
      }
    }

    loadUsers();
    return () => controller.abort();
  }, [reloadCounter]);

  function updateField(event) {
    setForm({ ...form, [event.target.name]: event.target.value });
  }

  async function submitUser(event) {
    event.preventDefault();
    setFormError('');
    setSuccessMessage('');
    setIsSubmitting(true);

    try {
      const response = await fetch(usersUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      await getResponseData(response);
      setForm({ nome: '', email: '' });
      setSuccessMessage('Usuário cadastrado com sucesso.');
      setReloadCounter((counter) => counter + 1);
    } catch (error) {
      setFormError(error.message);
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <main className="page">
      <header className="page-header">
        <p className="eyebrow">Projeto PTAS</p>
        <h1>Usuários</h1>
        <p>Consulte os usuários ativos e cadastre um novo.</p>
      </header>

      <section className="panel" aria-labelledby="create-heading">
        <h2 id="create-heading">Novo usuário</h2>
        <form onSubmit={submitUser}>
          <label htmlFor="nome">Nome</label>
          <input
            id="nome"
            name="nome"
            value={form.nome}
            onChange={updateField}
            required
            autoComplete="name"
          />

          <label htmlFor="email">E-mail</label>
          <input
            id="email"
            name="email"
            type="email"
            value={form.email}
            onChange={updateField}
            required
            autoComplete="email"
          />

          <button type="submit" disabled={isSubmitting}>
            {isSubmitting ? 'Salvando…' : 'Cadastrar usuário'}
          </button>
        </form>
        {formError && <p className="message error" role="alert">{formError}</p>}
        {successMessage && <p className="message success" role="status">{successMessage}</p>}
      </section>

      <section className="panel" aria-labelledby="list-heading">
        <div className="section-heading">
          <h2 id="list-heading">Usuários cadastrados</h2>
          <button
            className="secondary-button"
            type="button"
            onClick={() => setReloadCounter((counter) => counter + 1)}
            disabled={isLoading}
          >
            Atualizar
          </button>
        </div>
        {isLoading && <p role="status">Carregando usuários…</p>}
        {listError && <p className="message error" role="alert">{listError}</p>}
        {!isLoading && !listError && users.length === 0 && <p>Nenhum usuário cadastrado.</p>}
        {!isLoading && !listError && users.length > 0 && (
          <ul className="user-list">
            {users.map((user) => (
              <li key={user.id}>
                <span>{user.nome}</span>
                <span className="user-email">{user.email}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}
