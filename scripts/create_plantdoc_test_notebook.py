"""Generate notebook 10_colab_test_on_plantdoc.ipynb"""
import json
from pathlib import Path

cells = []

def md(source):
    cells.append({"cell_type": "markdown", "metadata": {}, "source": source.splitlines(True), "id": f"md{len(cells)}"})

def code(source):
    cells.append({"cell_type": "code", "metadata": {}, "source": source.splitlines(True), "outputs": [], "execution_count": None, "id": f"code{len(cells)}"})

# ── Title ──
md("""# Test du modèle ConvNeXt-Tiny sur PlantDoc (images terrain)

Ce notebook évalue le modèle **ConvNeXt-Tiny** (entraîné sur PlantVillage, images de labo)
sur le dataset **PlantDoc** (images réelles du terrain, collectées sur internet).

**Objectif** : mesurer le **"lab-to-field gap"** — est-ce que le modèle entraîné sur des images
de laboratoire fonctionne bien sur des photos prises dans des conditions réelles ?

Étapes :
1. Installer les dépendances et monter Google Drive
2. Charger et explorer PlantDoc
3. Mapper et filtrer les classes (nettoyage)
4. Charger le modèle ConvNeXt depuis Google Drive
5. Évaluer sur PlantDoc
6. Afficher les résultats (accuracy, confusion matrix, rapport par classe)
""")

# ── Cell 1: Install ──
code("""%pip install -q datasets huggingface_hub tqdm scikit-learn matplotlib seaborn pillow
# Do not upgrade torch or torchvision: keep Colab's CUDA-compatible versions.""")

# ── Cell 2: Mount Drive & Config ──
md("## 1. Configuration et montage de Google Drive")

code("""from google.colab import drive
drive.mount('/content/drive')

from pathlib import Path
import os, json, warnings
import numpy as np
import pandas as pd
import torch
from PIL import Image

# ── Paths to your trained model ──
BACKBONE = 'convnext_tiny'
WORK_ROOT = Path('/content/drive/MyDrive/plant-disease/plantvillage_classifier')
RUN_ROOT = WORK_ROOT / f'runs/{BACKBONE}'
IMAGE_SIZE = 224

print('Model directory:', RUN_ROOT)
print('Files present:', [f.name for f in RUN_ROOT.iterdir()] if RUN_ROOT.exists() else 'NOT FOUND')
""")

# ── Cell 3: Load PlantDoc ──
md("""## 2. Charger et explorer PlantDoc

PlantDoc est un dataset de **2 578 images** de feuilles malades, collectées sur internet.
Contrairement à PlantVillage (fond uni, éclairage contrôlé), ces photos montrent des feuilles
dans des conditions réelles : arrière-plans variés, éclairage naturel, angles différents.
""")

code("""from datasets import load_dataset

plantdoc = load_dataset('geraldmc/plantdoc-full')
source = plantdoc[next(iter(plantdoc.keys()))]

print(f'PlantDoc: {len(source)} images total')
print(f'Colonnes: {list(source.features.keys())}')
print(f'Classes PlantDoc: {len(set(source["class_label"]))}')
print()

# Afficher toutes les classes PlantDoc
all_plantdoc_classes = sorted(set(source['class_label']))
for i, name in enumerate(all_plantdoc_classes):
    count = source['class_label'].count(name)
    print(f'  {i:2d}. {name} ({count} images)')
""")

# ── Cell 4: Mapping ──
md("""## 3. Mapping et nettoyage des classes

Le modèle ConvNeXt a été entraîné sur les 38 classes **PlantVillage**.
PlantDoc utilise des noms de classes **différents**.
Il faut donc mapper les noms PlantDoc → noms PlantVillage.

Ce mapping est basé sur le fichier `configs/mappings/plantdoc.yaml` du projet.

**Nettoyage effectué :**
- On ne garde que les classes PlantDoc qui correspondent à une classe PlantVillage
- On exclut les classes sans correspondance (ex: "Grape leaf", "Potato leaf", etc.)
- On exclut `tomato__spider_mites` car seulement 2 images (pas fiable statistiquement)
""")

code("""# ── Mapping PlantDoc label → PlantVillage class name ──
# Based on configs/mappings/plantdoc.yaml from the project

PLANTDOC_TO_PLANTVILLAGE = {
    'Apple Scab Leaf':                      'Apple___Apple_scab',
    'Apple rust leaf':                       'Apple___Cedar_apple_rust',
    'Apple leaf':                            'Apple___healthy',
    'Corn Gray leaf spot':                   'Corn_(maize)___Cercospora_leaf_spot Gray_leaf_spot',
    'Corn rust leaf':                        'Corn_(maize)___Common_rust_',
    'Corn leaf blight':                      'Corn_(maize)___Northern_Leaf_Blight',
    'Tomato Early blight leaf':              'Tomato___Early_blight',
    'Tomato Septoria leaf spot':             'Tomato___Septoria_leaf_spot',
    'Tomato leaf bacterial spot':            'Tomato___Bacterial_spot',
    'Tomato leaf late blight':               'Tomato___Late_blight',
    'Tomato leaf yellow virus':              'Tomato___Tomato_Yellow_Leaf_Curl_Virus',
    'Tomato leaf mosaic virus':              'Tomato___Tomato_mosaic_virus',
    'Tomato mold leaf':                      'Tomato___Leaf_Mold',
    'Tomato leaf':                           'Tomato___healthy',
    # Excluded: 'Tomato two spotted spider mites leaf' → only 2 images, not usable
}

# Load the model's class list from model_config.json
config_path = RUN_ROOT / 'model_config.json'
if config_path.exists():
    with open(config_path) as f:
        model_config = json.load(f)
    MODEL_CLASS_NAMES = model_config['class_names']
else:
    # Fallback: sorted PlantVillage class names (same order used during training)
    MODEL_CLASS_NAMES = sorted(set(PLANTDOC_TO_PLANTVILLAGE.values()) | {
        'Apple___Black_rot', 'Blueberry___healthy',
        'Cherry_(including_sour)___Powdery_mildew', 'Cherry_(including_sour)___healthy',
        'Corn_(maize)___healthy', 'Grape___Black_rot', 'Grape___Esca_(Black_Measles)',
        'Grape___Leaf_blight_(Isariopsis_Leaf_Spot)', 'Grape___healthy',
        'Orange___Haunglongbing_(Citrus_greening)', 'Peach___Bacterial_spot',
        'Peach___healthy', 'Pepper,_bell___Bacterial_spot', 'Pepper,_bell___healthy',
        'Potato___Early_blight', 'Potato___Late_blight', 'Potato___healthy',
        'Raspberry___healthy', 'Soybean___healthy', 'Squash___Powdery_mildew',
        'Strawberry___Leaf_scorch', 'Strawberry___healthy',
        'Tomato___Spider_mites Two-spotted_spider_mite', 'Tomato___Target_Spot',
    })

CLASS_TO_ID = {name: idx for idx, name in enumerate(MODEL_CLASS_NAMES)}

# Verify all mapped PlantVillage names exist in the model
for pd_label, pv_name in PLANTDOC_TO_PLANTVILLAGE.items():
    assert pv_name in CLASS_TO_ID, f'{pv_name} not in model classes!'

print(f'Model has {len(MODEL_CLASS_NAMES)} classes')
print(f'PlantDoc mapping covers {len(PLANTDOC_TO_PLANTVILLAGE)} classes')
print()
print('Mapping:')
for pd_label, pv_name in sorted(PLANTDOC_TO_PLANTVILLAGE.items()):
    print(f'  {pd_label:40s} → {pv_name} (ID {CLASS_TO_ID[pv_name]})')
""")

# ── Cell 5: Filter and prepare ──
md("""## 4. Filtrer et préparer les données PlantDoc

On ne garde que les images dont la classe PlantDoc a une correspondance PlantVillage.
On affiche aussi les statistiques pour savoir combien d'images on a par classe.
""")

code("""# Filter PlantDoc to only mappable images
mapped_indices = []
mapped_labels = []  # PlantVillage class IDs
mapped_names = []   # PlantVillage class names

excluded_classes = set()

for idx, row in enumerate(source):
    pd_label = row['class_label']
    if pd_label in PLANTDOC_TO_PLANTVILLAGE:
        pv_name = PLANTDOC_TO_PLANTVILLAGE[pd_label]
        mapped_indices.append(idx)
        mapped_labels.append(CLASS_TO_ID[pv_name])
        mapped_names.append(pv_name)
    else:
        excluded_classes.add(pd_label)

print(f'✅ Images retenues: {len(mapped_indices)} / {len(source)}')
print(f'❌ Classes PlantDoc exclues ({len(excluded_classes)}):')
for name in sorted(excluded_classes):
    count = source['class_label'].count(name)
    print(f'   - {name} ({count} images)')

print(f'\\n📊 Distribution par classe PlantVillage:')
from collections import Counter
class_counts = Counter(mapped_names)
for name, count in sorted(class_counts.items()):
    print(f'   {name}: {count} images')
print(f'   TOTAL: {sum(class_counts.values())} images')
""")

# ── Cell 6: Quality check ──
md("""## 5. Vérification de qualité (nettoyage)

Avant de tester, on vérifie que toutes les images sont lisibles et en bon état.
On vérifie aussi les dimensions et on signale les images problématiques.
""")

code("""# Quality check: verify all images are readable and RGB
from tqdm.auto import tqdm

bad_images = []
image_sizes = []

for i, idx in enumerate(tqdm(mapped_indices, desc='Checking images')):
    try:
        img = source[idx]['image']
        if img is None:
            bad_images.append((idx, 'None image'))
            continue
        img_rgb = img.convert('RGB')
        w, h = img_rgb.size
        image_sizes.append((w, h))
        if w < 32 or h < 32:
            bad_images.append((idx, f'Too small: {w}x{h}'))
    except Exception as e:
        bad_images.append((idx, str(e)))

if bad_images:
    print(f'⚠️ {len(bad_images)} images problématiques:')
    for idx, reason in bad_images:
        print(f'   Index {idx}: {reason}')
    # Remove bad images
    bad_set = {idx for idx, _ in bad_images}
    clean = [(i, l, n) for i, l, n in zip(mapped_indices, mapped_labels, mapped_names) if i not in bad_set]
    mapped_indices = [x[0] for x in clean]
    mapped_labels = [x[1] for x in clean]
    mapped_names = [x[2] for x in clean]
    print(f'   Après nettoyage: {len(mapped_indices)} images')
else:
    print(f'✅ Toutes les {len(mapped_indices)} images sont lisibles et valides')

sizes_arr = np.array(image_sizes)
print(f'\\n📐 Dimensions des images:')
print(f'   Min: {sizes_arr.min(axis=0)}')
print(f'   Max: {sizes_arr.max(axis=0)}')
print(f'   Moyenne: {sizes_arr.mean(axis=0).astype(int)}')
""")

# ── Cell 7: Load model ──
md("""## 6. Charger le modèle ConvNeXt-Tiny

On charge le meilleur modèle (`best.pt`) depuis Google Drive.
C'est le modèle entraîné sur PlantVillage avec 99.8% de précision en validation.
""")

code("""import torch.nn as nn
from torchvision.models import convnext_tiny, ConvNeXt_Tiny_Weights

device = torch.device('cuda' if torch.cuda.is_available() else 'cpu')

# Build model architecture
model = convnext_tiny(weights=None)  # No pretrained weights, we'll load our own
model.classifier[-1] = nn.Linear(model.classifier[-1].in_features, len(MODEL_CLASS_NAMES))

# Load trained weights
best_path = RUN_ROOT / 'best.pt'
if not best_path.exists():
    raise FileNotFoundError(
        f'best.pt not found in {RUN_ROOT}. '
        'Make sure the ConvNeXt training notebook has completed at least one epoch.'
    )

state = torch.load(best_path, map_location=device)
model.load_state_dict(state['model'])
model.to(device)
model.eval()

print(f'✅ Model loaded from: {best_path}')
print(f'   Backbone: {state.get("backbone", "unknown")}')
print(f'   Best val accuracy (PlantVillage): {state.get("best_val_acc", "unknown"):.4f}')
print(f'   Device: {device}')
print(f'   Parameters: {sum(p.numel() for p in model.parameters()) / 1e6:.1f}M')
""")

# ── Cell 8: Inference ──
md("""## 7. Évaluation sur PlantDoc

On passe chaque image PlantDoc dans le modèle et on compare la prédiction avec la vraie classe.
Les images sont redimensionnées à 224×224 et normalisées exactement comme pendant l'entraînement.
""")

code("""import torchvision.transforms.functional as TF
from tqdm.auto import tqdm

all_true = []     # true PlantVillage class IDs
all_pred = []     # predicted class IDs
all_probs = []    # full probability vectors

with torch.no_grad():
    for i, idx in enumerate(tqdm(mapped_indices, desc='Testing on PlantDoc')):
        # Load and preprocess image (same as training)
        img = source[idx]['image'].convert('RGB')
        img = TF.resize(img, [IMAGE_SIZE, IMAGE_SIZE], antialias=True)
        tensor = TF.to_tensor(img)
        tensor = TF.normalize(tensor, [0.485, 0.456, 0.406], [0.229, 0.224, 0.225])
        tensor = tensor.unsqueeze(0).to(device)

        # Inference
        with torch.autocast(device_type=device.type, dtype=torch.float16, enabled=device.type == 'cuda'):
            logits = model(tensor)

        probs = logits.float().softmax(1).cpu().numpy()[0]
        pred_id = probs.argmax()

        all_true.append(mapped_labels[i])
        all_pred.append(pred_id)
        all_probs.append(probs)

y_true = np.array(all_true)
y_pred = np.array(all_pred)
y_score = np.array(all_probs)

print(f'\\n✅ Inference complete on {len(y_true)} PlantDoc images')
""")

# ── Cell 9: Results ──
md("""## 8. Résultats : PlantVillage vs PlantDoc

C'est le moment de vérité ! On compare les performances du modèle entraîné sur PlantVillage
(images de labo) quand il est testé sur PlantDoc (images du terrain).
""")

code("""from sklearn.metrics import classification_report, confusion_matrix, top_k_accuracy_score

# Get the class names that actually appear in our test set
test_class_ids = sorted(set(y_true))
test_class_names = [MODEL_CLASS_NAMES[i] for i in test_class_ids]

# ── Overall metrics ──
top1_acc = (y_true == y_pred).mean()
top3_acc = top_k_accuracy_score(y_true, y_score, k=3, labels=np.arange(len(MODEL_CLASS_NAMES)))

print('=' * 70)
print('RÉSULTATS : ConvNeXt-Tiny entraîné sur PlantVillage → testé sur PlantDoc')
print('=' * 70)
print(f'\\n🎯 Top-1 Accuracy: {top1_acc:.4f} ({top1_acc*100:.1f}%)')
print(f'🎯 Top-3 Accuracy: {top3_acc:.4f} ({top3_acc*100:.1f}%)')
print(f'\\n📊 Images testées: {len(y_true)}')
print(f'📊 Classes testées: {len(test_class_ids)}')

# ── Per-class report ──
print('\\n' + '=' * 70)
print('RAPPORT PAR CLASSE')
print('=' * 70)
print(classification_report(
    y_true, y_pred,
    labels=test_class_ids,
    target_names=test_class_names,
    digits=4,
    zero_division=0
))

# ── Save results ──
results = {
    'test_dataset': 'PlantDoc (geraldmc/plantdoc-full)',
    'train_dataset': 'PlantVillage (geraldmc/plantvillage-full)',
    'backbone': BACKBONE,
    'top1_accuracy_plantdoc': float(top1_acc),
    'top3_accuracy_plantdoc': float(top3_acc),
    'num_images_tested': int(len(y_true)),
    'num_classes_tested': int(len(test_class_ids)),
    'tested_classes': test_class_names,
}
results_path = RUN_ROOT / 'plantdoc_test_results.json'
results_path.write_text(json.dumps(results, indent=2) + '\\n')
print(f'\\n💾 Results saved to: {results_path}')
""")

# ── Cell 10: Confusion matrix ──
md("""## 9. Matrice de confusion

La matrice de confusion montre, pour chaque vraie classe, combien d'images ont été
correctement classées et combien ont été confondues avec d'autres classes.
""")

code("""import matplotlib.pyplot as plt
import seaborn as sns

matrix = confusion_matrix(y_true, y_pred, labels=test_class_ids)

# Short names for readability
short_names = [n.replace('___', '\\n').replace('_(maize)', '') for n in test_class_names]

plt.figure(figsize=(14, 12))
sns.heatmap(matrix, annot=True, fmt='d', cmap='Blues',
            xticklabels=short_names, yticklabels=short_names)
plt.xticks(rotation=45, ha='right', fontsize=9)
plt.yticks(rotation=0, fontsize=9)
plt.xlabel('Prédit', fontsize=12)
plt.ylabel('Vrai', fontsize=12)
plt.title('Matrice de confusion — ConvNeXt-Tiny sur PlantDoc (terrain)', fontsize=14)
plt.tight_layout()
plt.savefig(RUN_ROOT / 'confusion_matrix_plantdoc.png', dpi=150)
plt.show()
""")

# ── Cell 11: Comparison ──
md("""## 10. Comparaison PlantVillage vs PlantDoc

Ce graphique compare la précision par classe entre le test sur PlantVillage (labo)
et le test sur PlantDoc (terrain), pour visualiser le "lab-to-field gap".
""")

code("""# Per-class accuracy on PlantDoc
per_class_acc = {}
for cls_id in test_class_ids:
    mask = y_true == cls_id
    if mask.sum() > 0:
        acc = (y_pred[mask] == cls_id).mean()
        per_class_acc[MODEL_CLASS_NAMES[cls_id]] = acc

# Display comparison
print('\\n📊 Précision par classe sur PlantDoc:')
print(f'{"Classe":<55} {"Accuracy":>10} {"Images":>8}')
print('-' * 75)

accs = []
names_short = []
counts = []
for name, acc in sorted(per_class_acc.items()):
    n = (y_true == CLASS_TO_ID[name]).sum()
    print(f'{name:<55} {acc:>10.1%} {n:>8}')
    accs.append(acc * 100)
    names_short.append(name.replace('___', ' / ').replace('_(maize)', ''))
    counts.append(n)

# Bar chart
fig, ax = plt.subplots(figsize=(12, 6))
colors = ['#2ecc71' if a >= 70 else '#e74c3c' if a < 50 else '#f39c12' for a in accs]
bars = ax.barh(range(len(accs)), accs, color=colors)
ax.set_yticks(range(len(accs)))
ax.set_yticklabels(names_short, fontsize=9)
ax.set_xlabel('Accuracy (%)')
ax.set_title('Précision par classe — ConvNeXt sur PlantDoc (terrain)')
ax.axvline(x=99.8, color='blue', linestyle='--', alpha=0.5, label='Val accuracy PlantVillage (99.8%)')
ax.set_xlim(0, 105)

# Add value labels
for bar, acc in zip(bars, accs):
    ax.text(bar.get_width() + 1, bar.get_y() + bar.get_height()/2, f'{acc:.0f}%',
            va='center', fontsize=9)

ax.legend()
plt.tight_layout()
plt.savefig(RUN_ROOT / 'per_class_accuracy_plantdoc.png', dpi=150)
plt.show()
""")

# ── Cell 12: Sample predictions ──
md("""## 11. Exemples de prédictions (correctes et erreurs)

Visualisons quelques images pour comprendre où le modèle réussit et où il échoue.
""")

code("""import random

# Separate correct and incorrect predictions
correct_indices = [i for i in range(len(y_true)) if y_true[i] == y_pred[i]]
wrong_indices = [i for i in range(len(y_true)) if y_true[i] != y_pred[i]]

print(f'✅ Prédictions correctes: {len(correct_indices)} ({len(correct_indices)/len(y_true)*100:.1f}%)')
print(f'❌ Prédictions incorrectes: {len(wrong_indices)} ({len(wrong_indices)/len(y_true)*100:.1f}%)')

def show_predictions(indices, title, n=8):
    if not indices:
        print(f'No {title} to show')
        return
    sample = random.sample(indices, min(n, len(indices)))
    fig, axes = plt.subplots(2, 4, figsize=(16, 8))
    fig.suptitle(title, fontsize=14)
    for ax, i in zip(axes.flat, sample):
        img = source[mapped_indices[i]]['image'].convert('RGB')
        ax.imshow(img)
        true_name = MODEL_CLASS_NAMES[y_true[i]].split('___')[-1]
        pred_name = MODEL_CLASS_NAMES[y_pred[i]].split('___')[-1]
        conf = y_score[i][y_pred[i]] * 100
        color = 'green' if y_true[i] == y_pred[i] else 'red'
        ax.set_title(f'Vrai: {true_name}\\nPrédit: {pred_name} ({conf:.0f}%)',
                     fontsize=8, color=color)
        ax.axis('off')
    for ax in axes.flat[len(sample):]:
        ax.axis('off')
    plt.tight_layout()
    plt.show()

show_predictions(correct_indices, '✅ Prédictions correctes')
show_predictions(wrong_indices, '❌ Prédictions incorrectes')
""")

# ── Cell 13: Summary ──
md("""## 12. Conclusion

### Interprétation des résultats

- **Top-1 accuracy PlantVillage (validation)** : ~99.8% — le modèle est excellent sur les images de labo
- **Top-1 accuracy PlantDoc (terrain)** : voir résultat ci-dessus

La différence entre ces deux scores est le **"lab-to-field gap"**.
Un écart important est **normal et attendu** car :
- Les images PlantVillage ont un fond uni et un éclairage contrôlé
- Les images PlantDoc montrent des feuilles dans leur environnement naturel
- Certaines classes PlantDoc ont très peu d'images (< 100)

### Pour le rapport
- Citez les deux scores (PlantVillage et PlantDoc) pour montrer la différence
- La matrice de confusion montre quelles maladies sont confondues
- Le graphique par classe identifie les maladies les plus difficiles à reconnaître en terrain
""")

# ── Build notebook ──
nb = {
    "nbformat": 4,
    "nbformat_minor": 5,
    "metadata": {
        "accelerator": "GPU",
        "colab": {"provenance": [], "gpuType": "T4"},
        "kernelspec": {"display_name": "Python 3", "name": "python3"},
        "language_info": {"name": "python", "version": "3.10"}
    },
    "cells": cells,
}

out = Path(__file__).resolve().parent.parent / "notebooks" / "10_colab_test_on_plantdoc.ipynb"
out.write_text(json.dumps(nb, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
print(f"Created: {out}")
