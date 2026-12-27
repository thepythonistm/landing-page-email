import { useState } from 'react';
import './App.css';

const initialForm = { name: '', phone: '', address: '', note: '' };

export default function App() {
  const [form, setForm] = useState(initialForm);
  const [quantity, setQuantity] = useState(1);
  const [errors, setErrors] = useState({});
  const [submitted, setSubmitted] = useState(false);
  const [sending, setSending] = useState(false);
  const [submitError, setSubmitError] = useState('');

  const update = (field) => (e) => {
    setForm((f) => ({ ...f, [field]: e.target.value }));
    setErrors((err) => ({ ...err, [field]: '' }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const next = {};
    if (!form.name.trim()) next.name = 'Veuillez entrer votre nom / المرجو إدخال الاسم الكامل';
    if (!form.phone.trim()) next.phone = 'Veuillez entrer votre numéro / المرجو إدخال رقم الهاتف';
    if (!form.address.trim()) next.address = 'Veuillez entrer votre adresse / المرجو إدخال عنوان التوصيل';
    setErrors(next);
    if (Object.keys(next).length > 0) return;

    // Send the order to our backend, which forwards it automatically
    // by email automatically to the seller.
    // The customer stays on this page — no Gmail, no WhatsApp, no extra click.
    setSending(true);
    setSubmitError('');
    try {
      const res = await fetch('/api/order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...form, quantity }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.ok) throw new Error(data.error || 'Send failed');
      setSubmitted(true);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch {
      setSubmitError(
        "Une erreur s'est produite, veuillez réessayer. / حدث خطأ، المرجو إعادة المحاولة"
      );
    } finally {
      setSending(false);
    }
  };

  const reset = () => {
    setForm(initialForm);
    setQuantity(1);
    setErrors({});
    setSubmitted(false);
  };

  return (
    <div className="page">
      <header className="topbar">
        <span className="lang-pill">FR&nbsp;/&nbsp;AR</span>
        <span className="cod-pill">
          <span className="check">✓</span>
          Paiement à la livraison&nbsp;|&nbsp;الدفع عند الاستلام
        </span>
      </header>

      <main className="hero">
        <span className="sparkle s1" /><span className="sparkle s2" />
        <span className="sparkle s3" /><span className="sparkle s4" />
        <span className="sparkle s5" /><span className="sparkle s6" />

        <section className="badges" aria-label="Avantages">
          <div className="badge badge-scooter">
            <span className="badge-icon">🛵</span>
            <span className="badge-text">LIVRAISON RAPIDE • توصيل سريع</span>
            <span className="badge-sub orange">24h/48h</span>
          </div>
          <div className="badge badge-medal">
            <span className="badge-icon">🏅</span>
            <span className="badge-text">QUALITÉ PREMIUM • جودة ممتازة</span>
            <span className="badge-sub gold">100% Garanti</span>
          </div>
          <div className="badge badge-shield">
            <span className="badge-icon">🛡️</span>
            <span className="badge-text">100% FIABLE &amp; SÉCURISÉ</span>
            <span className="badge-sub blue">ثقة ومصداقية</span>
          </div>
        </section>

        <section className="card">
          {submitted ? (
            <div className="success">
              <div className="success-icon">✓</div>
              <h1>Commande confirmée&nbsp;!<br />تم تأكيد طلبك بنجاح</h1>
              <p>Merci {form.name}. Nous vous appellerons au {form.phone} pour confirmer.</p>
              <p>شكراً لك. سنتصل بك قريباً لتأكيد الطلب.</p>
              <div className="summary">
                <div><span>Nom / الاسم</span><strong>{form.name}</strong></div>
                <div><span>Téléphone / الهاتف</span><strong>{form.phone}</strong></div>
                <div><span>Adresse / العنوان</span><strong>{form.address}</strong></div>
                <div><span>Quantité / الكمية</span><strong>{quantity}</strong></div>
                {form.note && <div><span>Note / ملاحظة</span><strong>{form.note}</strong></div>}
              </div>
              <button type="button" className="cta" onClick={reset}>
                <span className="cta-main">NOUVELLE COMMANDE | طلب جديد</span>
              </button>
            </div>
          ) : (
            <>
              <h1 className="title">COMMANDEZ EN 1 MINUTE • اطلب في دقيقة واحدة</h1>
              <p className="subtitle">
                Remplissez le formulaire ci-dessous pour confirmer votre commande •{' '}
                املأ الاستمارة أدناه لتأكيد طلبك
              </p>

              <form onSubmit={handleSubmit} noValidate>
                <label className="field">
                  <span className="label">Nom et Prénom / الاسم الكامل</span>
                  <span className={`input-wrap ${errors.name ? 'has-error' : ''}`}>
                    <span className="input-icon">👤</span>
                    <input
                      type="text"
                      value={form.name}
                      onChange={update('name')}
                      placeholder="Votre nom complet / الاسم الكامل"
                      autoComplete="name"
                    />
                  </span>
                  {errors.name && <span className="error">{errors.name}</span>}
                </label>

                <label className="field">
                  <span className="label">Numéro de Téléphone / رقم الهاتف</span>
                  <span className={`input-wrap ${errors.phone ? 'has-error' : ''}`}>
                    <span className="input-icon">📞</span>
                    <input
                      type="tel"
                      inputMode="tel"
                      value={form.phone}
                      onChange={update('phone')}
                      placeholder="06XX XX XX XX / رقم الهاتف"
                      autoComplete="tel"
                    />
                  </span>
                  {errors.phone && <span className="error">{errors.phone}</span>}
                </label>

                <label className="field">
                  <span className="label">Adresse de Livraison / عنوان التوصيل</span>
                  <span className={`input-wrap ${errors.address ? 'has-error' : ''}`}>
                    <span className="input-icon">📍</span>
                    <input
                      type="text"
                      value={form.address}
                      onChange={update('address')}
                      placeholder="Adresse complète, Ville / العنوان الكامل والمدينة"
                      autoComplete="street-address"
                    />
                  </span>
                  {errors.address && <span className="error">{errors.address}</span>}
                </label>

                <div className="field">
                  <span className="label">Quantité / الكمية</span>
                  <div className="quantity-row">
                    <div className="stepper">
                      <button
                        type="button"
                        aria-label="Diminuer la quantité"
                        onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                        disabled={quantity <= 1}
                      >−</button>
                      <span className="qty">{quantity}</span>
                      <button
                        type="button"
                        aria-label="Augmenter la quantité"
                        onClick={() => setQuantity((q) => Math.min(99, q + 1))}
                      >+</button>
                    </div>
                    <strong className="total">
                      Total: {quantity} Produit{quantity > 1 ? 's' : ''}
                    </strong>
                  </div>
                </div>

                <label className="field">
                  <span className="label">
                    Demande spéciale (Optionnel) / ملاحظة أو طلب خاص (اختياري)
                  </span>
                  <span className="input-wrap textarea-wrap">
                    <span className="input-icon">💬</span>
                    <textarea
                      rows="3"
                      value={form.note}
                      onChange={update('note')}
                      placeholder="Spécifications, taille, couleur... / أي تعليمات أو طلب خاص..."
                    />
                  </span>
                </label>

                {submitError && <p className="submit-error">{submitError}</p>}

                <button type="submit" className="cta" disabled={sending}>
                  <span className="cta-main">
                    {sending
                      ? 'ENVOI EN COURS... | جاري الإرسال...'
                      : '🛒 COMMANDEZ MAINTENANT | اطلب الآن'}
                  </span>
                  <span className="cta-sub">💳 Paiement à la livraison • الدفع عند الاستلام</span>
                </button>
              </form>
            </>
          )}
        </section>
      </main>
    </div>
  );
}
