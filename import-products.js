// ================================================================
//  IMPORT PRODUCTS FROM CSV
//  Convertit le fichier CSV en JSON et l'ajoute à products.json
// ================================================================

const fs = require('fs');
const path = require('path');
const csv = require('csv-parse/sync');

const CSV_FILE = path.join(__dirname, 'wc-product-export-3-5-2026-1777771088020.csv');
const DATA_DIR = path.join(__dirname, 'data');
const PRODUCTS_F = path.join(DATA_DIR, 'products.json');

// Créer le dossier data s'il n'existe pas
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

// Lire le fichier CSV
const csvContent = fs.readFileSync(CSV_FILE, 'utf8');
const records = csv.parse(csvContent, {
  columns: true,
  skip_empty_lines: true,
});

// Transformer les enregistrements CSV en produits
const products = records.map((row, index) => ({
  id: `p-${row.ID || Date.now() + index}`,
  name: row.Name || 'Produit sans nom',
  description: row.Description || row['Short description'] || '',
  price: parseFloat(row['Regular price']) || 0,
  salePrice: row['Sale price'] ? parseFloat(row['Sale price']) : null,
  category: row.Categories || 'Divers',
  catFr: row.Categories || 'Divers',
  image: row.Images ? row.Images.split(', ')[0] : '',
  images: row.Images ? row.Images.split(', ') : [],
  inStock: row['In stock?'] === '1' ? true : false,
  stock: parseInt(row.Stock) || 0,
  badge: row['Is featured?'] === '1' ? 'Nouveau' : '',
  sku: row.SKU || '',
  tags: row.Tags || '',
}));

// Lire les produits existants
let existingProducts = [];
if (fs.existsSync(PRODUCTS_F)) {
  try {
    existingProducts = JSON.parse(fs.readFileSync(PRODUCTS_F, 'utf8'));
  } catch (err) {
    console.log('⚠️  Erreur lors de la lecture de products.json');
  }
}

// Fusionner les produits (ajouter les nouveaux)
const mergedProducts = [...existingProducts];
products.forEach(newProduct => {
  const exists = mergedProducts.find(p => p.sku === newProduct.sku && newProduct.sku);
  if (!exists) {
    mergedProducts.push(newProduct);
  }
});

// Écrire le fichier JSON
fs.writeFileSync(PRODUCTS_F, JSON.stringify(mergedProducts, null, 2), 'utf8');

console.log(`✅ ${products.length} produits importés avec succès !`);
console.log(`📊 Total: ${mergedProducts.length} produits dans la base de données`);
