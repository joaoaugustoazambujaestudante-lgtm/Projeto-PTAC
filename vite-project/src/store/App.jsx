import { useEffect, useState } from 'react'
import './App.css'
import { initialProducts } from './catalog.js'

const CART_KEY = 'ptac-store-cart'
const CART_ID_KEY = 'ptac-store-cart-id'
const CART_SYNC_KEY = 'ptac-store-cart-synced'
const CATALOGO_ANTIGO_KEY = 'ptac-store-products'
const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000/api/v1/products'
const API_ORIGIN = new URL(API_URL).origin

const formularioVazio = {
  name: '',
  description: '',
  category: '',
  price: '',
}

function lerCarrinho() {
  try {
    const salvo = JSON.parse(localStorage.getItem(CART_KEY) || '[]')
    return Array.isArray(salvo) ? salvo : []
  } catch {
    return []
  }
}

function obterIdCarrinho() {
  try {
    let cartId = localStorage.getItem(CART_ID_KEY)
    if (!cartId) {
      cartId = crypto.randomUUID()
      localStorage.setItem(CART_ID_KEY, cartId)
    }
    return cartId
  } catch {
    return crypto.randomUUID()
  }
}

function formatarPreco(valor) {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  }).format(valor)
}

function normalizarProduto(item) {
  if (item === null || typeof item !== 'object' || Array.isArray(item)) {
    return null
  }

  const nome = item.name ?? item.nome ?? item.title ?? item.titulo
  const preco = Number(item.price ?? item.preco ?? item.valor)

  if (typeof nome !== 'string' || nome.trim() === '' || !Number.isFinite(preco) || preco < 0) {
    return null
  }

  const image = String(item.image ?? item.imagem ?? '')

  return {
    id: String(item.id ?? item._id),
    name: nome.trim(),
    description: String(item.description ?? item.descricao ?? ''),
    category: String(item.category ?? item.categoria ?? 'Eletrônicos'),
    price: preco,
    image: image.startsWith('/uploads/') ? new URL(image, API_ORIGIN).toString() : image,
  }
}

async function buscarCatalogo() {
  const resposta = await fetch(`${API_URL}?limit=100`)
  if (!resposta.ok) throw new Error(`A API respondeu com status ${resposta.status}.`)
  const respostaJson = await resposta.json()
  const dados = Array.isArray(respostaJson) ? respostaJson : respostaJson?.data
  if (!Array.isArray(dados)) throw new Error('A resposta da API não contém uma lista de produtos.')
  return dados.map(normalizarProduto).filter(Boolean)
}

async function enviarRequisicao(url, opcoes) {
  const resposta = await fetch(url, opcoes)
  if (resposta.status === 204) return null
  const dados = await resposta.json()
  if (!resposta.ok) {
    throw new Error(dados.detalhe || dados.message || `A API respondeu com status ${resposta.status}.`)
  }
  return dados
}

async function sincronizarCatalogoInicial() {
  let antigos = []
  try {
    const salvo = JSON.parse(localStorage.getItem(CATALOGO_ANTIGO_KEY) || '[]')
    if (Array.isArray(salvo)) antigos = salvo
  } catch {
    antigos = []
  }

  const produtos = new Map()
  for (const item of [...initialProducts, ...antigos]) {
    const produto = normalizarProduto(item)
    if (!produto || produto.price <= 0) continue
    const key = produto.name.toLocaleLowerCase('pt-BR')
    if (!produtos.has(key)) {
      produtos.set(key, {
        name: produto.name,
        category: produto.category.trim().length >= 2 ? produto.category : 'Eletrônicos',
        price: produto.price,
        stock: 0,
        description: produto.description,
        image: produto.image,
      })
    }
  }

  return enviarRequisicao(`${API_URL}/bootstrap`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ products: [...produtos.values()] }),
  })
}

async function carregarCarrinhoSalvo(cartId, catalogo) {
  const local = lerCarrinho()
  const resposta = await fetch(`${API_URL.replace('/products', '/cart')}/${cartId}`)
  if (!resposta.ok) throw new Error(`Não foi possível carregar o carrinho (${resposta.status}).`)
  const { items } = await resposta.json()
  const sincronizado = localStorage.getItem(CART_SYNC_KEY) === 'true'
  let carrinho = items

  if (!sincronizado && items.length === 0 && local.length > 0) {
    let catalogoAntigo = []
    try {
      const salvo = JSON.parse(localStorage.getItem(CATALOGO_ANTIGO_KEY) || '[]')
      if (Array.isArray(salvo)) catalogoAntigo = salvo
    } catch {
      catalogoAntigo = []
    }
    carrinho = local.flatMap(item => {
      const produtoAntigo = catalogoAntigo.find(produto => String(produto.id) === String(item.id))
      const nomeAntigo = String(produtoAntigo?.name ?? produtoAntigo?.nome ?? '')
      const produtoAtual = catalogo.find(produto => (
        produto.name.toLocaleLowerCase('pt-BR') === nomeAntigo.toLocaleLowerCase('pt-BR')
      ))
      return produtoAtual ? [{ ...item, id: produtoAtual.id }] : []
    })
  }

  if (carrinho !== items) {
    await enviarRequisicao(`${API_URL.replace('/products', '/cart')}/${cartId}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ items: carrinho }),
    })
  }

  localStorage.setItem(CART_KEY, JSON.stringify(carrinho))
  localStorage.setItem(CART_SYNC_KEY, 'true')
  return carrinho
}

function App() {
  const [produtos, setProdutos] = useState([])
  const [carrinho, setCarrinho] = useState(lerCarrinho)
  const [cartId] = useState(obterIdCarrinho)
  const [busca, setBusca] = useState('')
  const [produtoSelecionado, setProdutoSelecionado] = useState(null)
  const [carregandoApi, setCarregandoApi] = useState(true)
  const [erroApi, setErroApi] = useState('')
  const [aviso, setAviso] = useState('')
  const [produtoEmEdicao, setProdutoEmEdicao] = useState(null)
  const [formulario, setFormulario] = useState(formularioVazio)
  const [arquivoImagem, setArquivoImagem] = useState(null)

  async function salvarCarrinho(novoCarrinho, mensagem) {
    setCarrinho(novoCarrinho)
    try {
      localStorage.setItem(CART_KEY, JSON.stringify(novoCarrinho))
    } catch {
      setAviso('Não foi possível manter uma cópia local do carrinho.')
    }
    try {
      await enviarRequisicao(`${API_URL.replace('/products', '/cart')}/${cartId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ items: novoCarrinho }),
      })
      localStorage.setItem(CART_SYNC_KEY, 'true')
      setAviso(mensagem)
    } catch (error) {
      setErroApi(`Carrinho salvo apenas neste navegador: ${error.message}`)
    }
  }

  useEffect(() => {
    let ativo = true
    sincronizarCatalogoInicial()
      .then(async resposta => {
        if (!ativo) return
        const catalogo = (resposta.data || []).map(normalizarProduto).filter(Boolean)
        setProdutos(catalogo)
        setErroApi('')
        const items = await carregarCarrinhoSalvo(cartId, catalogo)
        if (ativo) setCarrinho(items)
      })
      .catch(error => {
        if (ativo) setErroApi(error instanceof TypeError
          ? 'Não foi possível acessar o PTAS. Confira se a API está em execução e se o CORS permite o PTAC.'
          : error.message)
      })
      .finally(() => {
        if (ativo) setCarregandoApi(false)
      })

    return () => { ativo = false }
  }, [cartId])

  const produtosFiltrados = produtos.filter(produto => {
    const texto = `${produto.name} ${produto.description} ${produto.category}`.toLocaleLowerCase('pt-BR')
    return texto.includes(busca.trim().toLocaleLowerCase('pt-BR'))
  })
  const produtoDetalhe = produtos.find(produto => produto.id === produtoSelecionado)

  const quantidadeNoCarrinho = carrinho.reduce((total, item) => total + item.quantity, 0)
  const totalCarrinho = carrinho.reduce((total, item) => {
    const produto = produtos.find(itemProduto => itemProduto.id === item.id)
    return total + (produto ? produto.price * item.quantity : 0)
  }, 0)

  function adicionarAoCarrinho(produto) {
    const existente = carrinho.find(item => item.id === produto.id)
    const novoCarrinho = existente
      ? carrinho.map(item => (
        item.id === produto.id ? { ...item, quantity: item.quantity + 1 } : item
      ))
      : [...carrinho, { id: produto.id, quantity: 1 }]

    salvarCarrinho(novoCarrinho, `${produto.name} adicionado ao carrinho.`)
  }

  function alterarQuantidade(id, variacao) {
    const novoCarrinho = carrinho
      .map(item => (
        item.id === id ? { ...item, quantity: item.quantity + variacao } : item
      ))
      .filter(item => item.quantity > 0)
    salvarCarrinho(novoCarrinho, 'Carrinho atualizado.')
  }

  function iniciarEdicao(produto) {
    setProdutoEmEdicao(produto.id)
    setArquivoImagem(null)
    setFormulario({
      name: produto.name,
      description: produto.description,
      category: produto.category,
      price: String(produto.price),
    })
  }

  function cancelarEdicao() {
    setProdutoEmEdicao(null)
    setFormulario(formularioVazio)
    setArquivoImagem(null)
  }

  async function salvarProduto(event) {
    event.preventDefault()
    const preco = Number(formulario.price)

    if (!formulario.name.trim() || !Number.isFinite(preco) || preco <= 0) {
      setAviso('Informe um nome e um preço maior que zero.')
      return
    }

    const dadosProduto = {
      name: formulario.name.trim(),
      description: formulario.description.trim(),
      category: formulario.category.trim() || 'Eletrônicos',
      price: preco,
    }

    let imagemTemporaria = ''
    let produtoSalvo = false
    try {
      setErroApi('')
      if (arquivoImagem) {
        const arquivo = new FormData()
        arquivo.append('image', arquivoImagem)
        const enviado = await enviarRequisicao(`${API_ORIGIN}/api/v1/uploads/products`, {
          method: 'POST',
          body: arquivo,
        })
        dadosProduto.image = enviado.image
        imagemTemporaria = enviado.image
      }

      if (produtoEmEdicao !== null) {
        await enviarRequisicao(`${API_URL}/${produtoEmEdicao}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(dadosProduto),
        })
        produtoSalvo = true
        setAviso('Produto atualizado no banco de dados.')
      } else {
        await enviarRequisicao(API_URL, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ...dadosProduto, stock: 0 }),
        })
        produtoSalvo = true
        setAviso('Produto cadastrado no banco de dados.')
      }
      await carregarCatalogoApi()
      cancelarEdicao()
    } catch (error) {
      if (imagemTemporaria && !produtoSalvo) {
        const nomeArquivo = imagemTemporaria.split('/').pop()
        enviarRequisicao(`${API_ORIGIN}/api/v1/uploads/products/${nomeArquivo}`, { method: 'DELETE' })
          .catch(() => {})
      }
      setErroApi(error.message)
    }
  }

  async function excluirProduto(id) {
    const produto = produtos.find(item => item.id === id)
    try {
      setErroApi('')
      await enviarRequisicao(`${API_URL}/${id}`, { method: 'DELETE' })
      setProdutos(produtosAtuais => produtosAtuais.filter(item => item.id !== id))
      const novoCarrinho = carrinho.filter(item => item.id !== id)
      if (novoCarrinho.length !== carrinho.length) {
        salvarCarrinho(novoCarrinho, 'Carrinho atualizado.')
      } else {
        setAviso(`${produto?.name ?? 'Produto'} excluído do banco de dados.`)
      }
      if (produtoEmEdicao === id) cancelarEdicao()
    } catch (error) {
      setErroApi(error.message)
    }
  }

  async function carregarCatalogoApi() {
    setCarregandoApi(true)
    setErroApi('')

    try {
      setProdutos(await buscarCatalogo())
    } catch (error) {
      setErroApi(error instanceof TypeError
        ? 'Não foi possível acessar o PTAS. Confira se a API está em execução e se o CORS permite o PTAC.'
        : error.message)
    } finally {
      setCarregandoApi(false)
    }
  }

  return (
    <main className="store">
      <header className="store-header">
        <a className="brand" href="#inicio" aria-label="Tech & Cia, início">
          <span className="brand-mark" aria-hidden="true">T</span>
          <span>tech<span className="brand-highlight">&</span>cia</span>
        </a>
        <nav className="header-actions" aria-label="Navegação principal">
          <a className="cart-link" href="#carrinho">
            Carrinho <span className="cart-count">{quantidadeNoCarrinho}</span>
          </a>
        </nav>
      </header>

      {produtoDetalhe ? (
        <section className="product-detail" aria-labelledby="product-detail-title">
          <nav className="breadcrumbs" aria-label="Navegação estrutural">
            <button onClick={() => setProdutoSelecionado(null)} type="button">Início</button>
            <span aria-hidden="true">/</span>
            <button onClick={() => setProdutoSelecionado(null)} type="button">Produtos</button>
            <span aria-hidden="true">/</span>
            <span>{produtoDetalhe.category}</span>
          </nav>
          <div className="product-detail-layout">
            <div className="product-detail-image">
              {produtoDetalhe.image ? (
                <img src={produtoDetalhe.image} alt={produtoDetalhe.name} />
              ) : (
                <span aria-hidden="true">{produtoDetalhe.category.slice(0, 1).toUpperCase()}</span>
              )}
            </div>
            <div className="product-detail-info">
              <p className="product-category">{produtoDetalhe.category}</p>
              <h1 id="product-detail-title">{produtoDetalhe.name}</h1>
              <p className="product-detail-description">
                {produtoDetalhe.description || 'Qualidade e praticidade para sua rotina.'}
              </p>
              <div className="product-about">
                <h2>Sobre o produto</h2>
                <p>{produtoDetalhe.description || 'Uma escolha prática para acompanhar você no dia a dia.'}</p>
                <p><strong>Categoria:</strong> {produtoDetalhe.category}</p>
              </div>
            </div>
            <aside className="product-purchase" aria-label="Comprar produto">
              <p className="eyebrow">Preço especial</p>
              <p className="product-detail-price">{formatarPreco(produtoDetalhe.price)}</p>
              <p className="purchase-note">Produto selecionado para você.</p>
              <button
                className="purchase-button"
                onClick={() => adicionarAoCarrinho(produtoDetalhe)}
                type="button"
              >
                Adicionar ao carrinho
              </button>
              <button
                className="back-to-catalog"
                onClick={() => setProdutoSelecionado(null)}
                type="button"
              >
                Continuar comprando
              </button>
            </aside>
          </div>
        </section>
      ) : (
        <>
          <section className="hero" id="inicio">
            <div>
              <p className="eyebrow">Tecnologia para o seu dia a dia</p>
              <h1>Encontre seu próximo favorito.</h1>
              <p>Explore produtos selecionados para trabalhar, estudar e se divertir.</p>
            </div>
            <div className="hero-art" aria-hidden="true">
              <span>⌁</span>
            </div>
          </section>

          <section className="catalog-section" aria-labelledby="catalog-title">
            <div className="section-heading">
              <div>
                <p className="eyebrow">Nossa seleção</p>
                <h2 id="catalog-title">Catálogo de produtos</h2>
                <button className="secondary-button" disabled={carregandoApi} onClick={carregarCatalogoApi} type="button">
                  {carregandoApi ? 'Atualizando...' : 'Atualizar catálogo'}
                </button>
              </div>
              <label className="search-box">
                <span className="visually-hidden">Buscar produtos</span>
                <span aria-hidden="true">⌕</span>
                <input
                  onChange={event => setBusca(event.target.value)}
                  placeholder="Buscar produtos"
                  type="search"
                  value={busca}
                />
              </label>
            </div>

            {produtosFiltrados.length === 0 ? (
              <p className="empty-state">
                {carregandoApi
                  ? 'Conectando ao banco de produtos...'
                  : erroApi
                    ? 'Catálogo indisponível. Verifique a conexão com o banco.'
                    : 'Nenhum produto encontrado para essa busca.'}
              </p>
            ) : (
              <ul className="product-grid">
                {produtosFiltrados.map((produto, indice) => (
                  <li className="product-card" key={produto.id}>
                    <div className={`product-art product-art-${indice % 4}`}>
                      {produto.image ? (
                        <img
                          className="product-image"
                          src={produto.image}
                          alt={produto.name}
                        />
                      ) : (
                        <span>{produto.category.slice(0, 1).toUpperCase()}</span>
                      )}
                    </div>
                    <div className="product-info">
                      <p className="product-category">{produto.category}</p>
                      <h3>{produto.name}</h3>
                      <p className="product-description">
                        {produto.description || 'Qualidade e praticidade para sua rotina.'}
                      </p>
                      <div className="product-buy">
                        <strong>{formatarPreco(produto.price)}</strong>
                        <button
                          className="details-button"
                          onClick={() => setProdutoSelecionado(produto.id)}
                          type="button"
                        >
                          Ver produto
                        </button>
                        <button onClick={() => adicionarAoCarrinho(produto)} type="button">
                          Adicionar
                        </button>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}

      <section className="cart-section" id="carrinho" aria-labelledby="cart-title">
        <div className="section-heading">
          <div>
            <p className="eyebrow">Sua seleção</p>
            <h2 id="cart-title">Carrinho</h2>
          </div>
        </div>
        {carrinho.length === 0 ? (
          <p className="empty-state">Seu carrinho está vazio. Adicione produtos do catálogo.</p>
        ) : (
          <>
            <ul className="cart-list">
              {carrinho.map(item => {
                const produto = produtos.find(itemProduto => itemProduto.id === item.id)
                if (!produto) return null

                return (
                  <li className="cart-item" key={item.id}>
                    <div>
                      <strong>{produto.name}</strong>
                      <span>{formatarPreco(produto.price)}</span>
                    </div>
                    <div className="quantity-controls" aria-label={`Quantidade de ${produto.name}`}>
                      <button
                        aria-label={`Remover uma unidade de ${produto.name}`}
                        onClick={() => alterarQuantidade(item.id, -1)}
                        type="button"
                      >
                        −
                      </button>
                      <span>{item.quantity}</span>
                      <button
                        aria-label={`Adicionar uma unidade de ${produto.name}`}
                        onClick={() => alterarQuantidade(item.id, 1)}
                        type="button"
                      >
                        +
                      </button>
                    </div>
                  </li>
                )
              })}
            </ul>
            <p className="cart-total"><span>Total</span><strong>{formatarPreco(totalCarrinho)}</strong></p>
          </>
        )}
      </section>

      <section className="admin-section" aria-labelledby="admin-title">
        <div className="section-heading">
          <div>
            <p className="eyebrow">Gestão da loja</p>
            <h2 id="admin-title">Área administrativa</h2>
          </div>
        </div>

        <form className="product-form" onSubmit={salvarProduto}>
          <h3>{produtoEmEdicao !== null ? 'Editar produto' : 'Cadastrar produto'}</h3>
          <div className="form-grid">
            <label>
              Nome
              <input
                onChange={event => setFormulario({ ...formulario, name: event.target.value })}
                required
                value={formulario.name}
              />
            </label>
            <label>
              Categoria
              <input
                onChange={event => setFormulario({ ...formulario, category: event.target.value })}
                placeholder="Eletrônicos"
                value={formulario.category}
              />
            </label>
            <label>
              Preço (R$)
              <input
                min="0.01"
                onChange={event => setFormulario({ ...formulario, price: event.target.value })}
                required
                step="0.01"
                type="number"
                value={formulario.price}
              />
            </label>
            <label className="description-field">
              Descrição
              <input
                onChange={event => setFormulario({ ...formulario, description: event.target.value })}
                value={formulario.description}
              />
            </label>
            <label className="file-field">
              Imagem do produto
              <input
                accept="image/jpeg,image/png,image/webp"
                onChange={event => setArquivoImagem(event.target.files?.[0] ?? null)}
                type="file"
              />
            </label>
          </div>
          <div className="form-actions">
            <button className="primary-button" type="submit">
              {produtoEmEdicao !== null ? 'Salvar alterações' : 'Cadastrar produto'}
            </button>
            {produtoEmEdicao !== null && (
              <button className="secondary-button" onClick={cancelarEdicao} type="button">
                Cancelar
              </button>
            )}
          </div>
        </form>

        <ul className="admin-list">
          {produtos.map(produto => (
            <li className="admin-item" key={produto.id}>
              <div>
                <strong>{produto.name}</strong>
                <span>{produto.category} · {formatarPreco(produto.price)}</span>
              </div>
              <div className="admin-actions">
                <button className="text-button" onClick={() => iniciarEdicao(produto)} type="button">
                  Editar
                </button>
                <button className="delete-button" onClick={() => excluirProduto(produto.id)} type="button">
                  Excluir
                </button>
              </div>
            </li>
          ))}
        </ul>
      </section>

      {carregandoApi && <p className="status-message" role="status">Carregando catálogo do PTAS...</p>}
      {erroApi && <p className="error-message" role="alert">{erroApi}</p>}
      {aviso && <p className="status-message" role="status">{aviso}</p>}
      <footer className="store-footer">Tech & Cia · Sua loja de tecnologia</footer>
    </main>
  )
}

export default App
