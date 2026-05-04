# La Bourgeoise® — Haute Chocolaterie Belge
## Guide d'installation complet

---

## Structure du projet

```
labourgeoise-v2/
├── public/                 ← Site vitrine (clients)
│   ├── index.html
│   ├── css/style.css
│   └── js/app.js
├── admin/                  ← Tableau de bord admin
│   ├── index.html
│   ├── admin.css
│   └── admin.js
├── data/                   ← Créé automatiquement
│   ├── products.json
│   └── orders.json
├── server.js               ← Serveur Node.js
├── package.json
├── .env.example            ← Modèle de configuration
└── service-account.json    ← À ajouter manuellement (Google Sheets)
```

---

## Installation & Démarrage

### Étape 1 — Installer Node.js
Téléchargez la version LTS sur https://nodejs.org (v18 ou supérieur)

### Étape 2 — Installer les dépendances
```bash
cd labourgeoise-v2
npm install
```

### Étape 3 — Configurer l'environnement
```bash
# Copier le fichier modèle
copy .env.example .env        # Windows
cp .env.example .env          # Mac/Linux

# Ouvrir .env et remplir vos clés
```

### Étape 4 — Lancer le serveur
```bash
npm start
```

### Accès
| Page | URL |
|------|-----|
| Site vitrine | http://localhost:3000 |
| Admin | http://localhost:3000/admin |
| Santé | http://localhost:3000/api/health |

**Mot de passe admin par défaut :** `admin123`
(Modifiable dans le tableau de bord → Paramètres)

---

## Configuration Payzone

Payzone est le système de paiement en ligne marocain.

### 1. Créer un compte
- Rendez-vous sur https://payzone.ma
- Inscrivez-vous en tant que marchand
- Récupérez votre `Merchant ID` et votre `Secret Key`

### 2. Configurer le .env
```env
PAYZONE_MERCHANT_ID=votre_merchant_id
PAYZONE_SECRET_KEY=votre_cle_secrete
PAYZONE_RETURN_URL=https://votresite.com/
PAYZONE_NOTIFY_URL=https://votresite.com/api/payzone/webhook
```

### 3. Fonctionnement
- **Paiement à la livraison (COD)** : Commande enregistrée directement
- **Paiement en ligne** : Redirection vers la page Payzone sécurisée
- **Webhook** : Payzone notifie automatiquement votre serveur après chaque paiement
- **Confirmation** : Le statut de commande passe à "Payé" automatiquement

### Endpoints Payzone
```
POST /api/payzone/create-session  ← Crée une session de paiement
POST /api/payzone/confirm         ← Confirme manuellement un paiement
POST /api/payzone/webhook         ← Notification serveur-à-serveur Payzone
```

---

## Configuration Google Sheets

### 1. Créer un Service Account Google
1. Allez sur https://console.cloud.google.com
2. Créez ou sélectionnez un projet
3. Activez l'API **Google Sheets API**
4. Allez dans **IAM & Admin → Service Accounts**
5. Créez un nouveau Service Account
6. Générez une clé JSON et téléchargez-la
7. Renommez-la `service-account.json` et placez-la à la racine du projet

### 2. Configurer le Spreadsheet
1. Créez un nouveau Google Sheet sur https://sheets.google.com
2. Partagez-le avec l'email du Service Account (permission Éditeur)
3. Copiez l'ID depuis l'URL :
   ```
   https://docs.google.com/spreadsheets/d/[VOTRE_ID_ICI]/edit
   ```
4. Ajoutez dans .env :
   ```env
   GOOGLE_SHEET_ID=votre_spreadsheet_id
   ```

### 3. Synchronisation
- **Automatique** : Chaque nouvelle commande est synchronisée instantanément
- **Manuelle** : Bouton "Sync Google Sheets" dans le tableau de bord admin
- **Format** : Les colonnes incluent produit, prix, mode de paiement, client, ville, statut, date

---

## API Reference

### Produits
```
GET    /api/products          ← Liste tous les produits
POST   /api/products          ← Ajouter un produit
PUT    /api/products/:id      ← Modifier un produit
DELETE /api/products/:id      ← Supprimer un produit
```

### Commandes
```
GET    /api/orders              ← Liste toutes les commandes
POST   /api/orders              ← Créer une commande
DELETE /api/orders/:id          ← Supprimer une commande
PATCH  /api/orders/:id/status   ← Mettre à jour le statut
```

### Utilitaires
```
POST   /api/sync-sheets         ← Synchroniser avec Google Sheets
GET    /api/health              ← Statut du serveur
```

---

## Déploiement en production

### Option A — VPS (recommandé)
```bash
# Installer PM2 pour garder le serveur actif
npm install -g pm2

# Lancer avec PM2
pm2 start server.js --name labourgeoise

# Démarrage automatique au reboot
pm2 save
pm2 startup
```

### Option B — Heroku / Railway / Render
```bash
# Configurez les variables d'environnement dans le dashboard
# PORT, PAYZONE_*, GOOGLE_SHEET_ID

# Déployez via Git
git push heroku main
```

### Important pour la production
1. Changez le mot de passe admin dans le tableau de bord
2. Mettez à jour `PAYZONE_RETURN_URL` et `PAYZONE_NOTIFY_URL` avec votre vrai domaine
3. Activez HTTPS (obligatoire pour Payzone en production)
4. Configurez un nom de domaine pointant vers votre serveur

---

## Fonctionnalités

### Site vitrine
- Design ultra-luxe français (Cinzel + EB Garamond)
- Curseur personnalisé animé
- Loader élégant au démarrage
- 11 produits réels extraits de La Bourgeoise
- Filtres par catégorie (Coffrets, Chocolaterie, Art d'Offrir)
- Modal de commande en 3 étapes
- **COD** : Formulaire → Confirmation directe
- **Payzone** : Formulaire → Page de paiement sécurisée → Confirmation
- Scroll reveal animations
- Témoignages clients réels
- Responsive mobile

### Tableau de bord admin
- Connexion sécurisée par mot de passe
- **Commandes** : Vue complète avec KPIs, filtres, recherche
- **Détail commande** : Bouton WhatsApp direct vers le client
- **Marquer comme Payé** : Pour les paiements en ligne
- **Produits** : Ajouter, modifier, supprimer
- **Analytiques** : Graphiques par ville, mode paiement, top produits
- **Paramètres** : Changer mot de passe, statut Payzone/Sheets, santé serveur
- Synchronisation Google Sheets en un clic

---

## Support

- WhatsApp : +212 659 601 717
- Email : Labourgeoisebyclassy@gmail.com
- Instagram : @labourgeoiseclassy
# labourgeoise
