"""Generate notebook 10_colab_plantdoc_classifier.ipynb — COMPLETE: load, clean, train, test."""
import json
from pathlib import Path

cells = []

def md(source):
    cells.append({"cell_type": "markdown", "metadata": {}, "source": source.splitlines(True), "id": f"md{len(cells)}"})

def code(source):
    cells.append({"cell_type": "code", "metadata": {}, "source": source.splitlines(True), "outputs": [], "execution_count": None, "id": f"code{len(cells)}"})

# ═══════════════════════════════════════════════════════════════
# TITLE
# ═══════════════════════════════════════════════════════════════
md("""# PlantDoc — Fine-tuning ConvNeXt-Tiny (images terrain)

Ce notebook **complet** reprend le même flux que le notebook PlantVillage (09), adapté pour **PlantDoc** :

1. ✅ Installer les dépendances
2. ✅ Charger PlantDoc depuis Hugging Face
3. ✅ Mapper et nettoyer les classes
4. ✅ Préparer les données (augmentation, splits, DataLoaders)
5. ✅ Charger le modèle ConvNeXt pré-entraîné sur PlantVillage
6. ✅ Fine-tuner sur PlantDoc (images terrain)
7. ✅ Tester et évaluer (accuracy, confusion matrix, rapport)
8. ✅ Exporter le modèle

**Objectif** : adapter le modèle entraîné sur des images de labo (PlantVillage)
pour qu'il fonctionne mieux sur des images réelles du terrain (PlantDoc).
""")

# ═══════════════════════════════════════════════════════════════
# CELL 1: INSTALL
# ═══════════════════════════════════════════════════════════════
code("""%pip install -q "pandas==2.2.3" "pyarrow<24,>=19"
%pip install -q datasets huggingface_hub tqdm scikit-learn matplotlib seaborn opencv-python-headless onnx
# Do not upgrade torch or torchvision: keep Colab's CUDA-compatible versions.""")

# ═══════════════════════════════════════════════════════════════
# CELL 2: CONFIG
# ═══════════════════════════════════════════════════════════════
md("## 1. Configuration")

code("""from google.colab import drive
drive.mount('/content/drive')

from pathlib import Path
import os, random, time, json, shutil, warnings, zipfile
import numpy as np
import pandas as pd
import torch
from PIL import Image

DATASET_ID = 'geraldmc/plantdoc-full'
BACKBONE = 'convnext_tiny'

SEED = 42
IMAGE_SIZE = 224
BATCH_SIZE = 16          # PlantDoc is smaller → smaller batch
NUM_WORKERS = 2
MAX_EPOCHS = 20          # More epochs for small dataset
HEAD_EPOCHS = 3          # Train head a bit longer
MAX_MINUTES_PER_SESSION = 45
CHECKPOINT_EVERY_STEPS = 100

WORK_ROOT = Path('/content/drive/MyDrive/plant-disease/plantdoc_classifier')
RUN_ROOT = WORK_ROOT / f'runs/{BACKBONE}'
WORK_ROOT.mkdir(parents=True, exist_ok=True)
RUN_ROOT.mkdir(parents=True, exist_ok=True)

# Path to PlantVillage-trained model (for transfer learning)
PV_MODEL_PATH = Path('/content/drive/MyDrive/plant-disease/plantvillage_classifier/runs/convnext_tiny/best.pt')

print('PlantDoc run directory:', RUN_ROOT)
print('PlantVillage model exists:', PV_MODEL_PATH.exists())
""")

# ═══════════════════════════════════════════════════════════════
# CELL 3: LOAD PLANTDOC
# ═══════════════════════════════════════════════════════════════
md("""## 2. Charger PlantDoc et mapper les classes

PlantDoc a **2 578 images** de 28 classes. On ne garde que les classes qui correspondent
aux classes PlantVillage (14 classes de pomme, maïs et tomate).

Le mapping est basé sur `configs/mappings/plantdoc.yaml` du projet.
""")

code("""from datasets import load_dataset

dataset = load_dataset(DATASET_ID)
source = dataset[next(iter(dataset.keys()))]

print(f'PlantDoc total: {len(source)} images, {len(set(source["class_label"]))} classes')

# ── Mapping PlantDoc → PlantVillage class names ──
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

# Our class list = only the mapped PlantVillage class names, sorted
CLASS_NAMES = sorted(set(PLANTDOC_TO_PLANTVILLAGE.values()))
CLASS_TO_ID = {name: idx for idx, name in enumerate(CLASS_NAMES)}
NUM_CLASSES = len(CLASS_NAMES)

print(f'\\nMapped to {NUM_CLASSES} PlantDoc classes:')
for idx, name in enumerate(CLASS_NAMES):
    print(f'  {idx}: {name}')
""")

# ═══════════════════════════════════════════════════════════════
# CELL 4: FILTER + CLEAN + SPLIT
# ═══════════════════════════════════════════════════════════════
md("""## 3. Filtrer, nettoyer et séparer (train/val/test)

**Nettoyage :**
- On ne garde que les images mappables
- On vérifie que chaque image est lisible et RGB
- On exclut les images trop petites (< 32px)

**Split :** PlantDoc a un split train/test. On crée un split validation
à partir du train (15%) pour le suivi de l'entraînement.
""")

code("""import collections
from sklearn.model_selection import train_test_split
from tqdm.auto import tqdm

# ── Step 1: Filter to mappable images and verify quality ──
print('Filtering and checking image quality...')
valid_rows = []  # (source_index, class_id, split)
excluded_classes = set()
bad_images = 0

for idx in tqdm(range(len(source)), desc='Scanning'):
    row = source[idx]
    pd_label = row['class_label']

    if pd_label not in PLANTDOC_TO_PLANTVILLAGE:
        excluded_classes.add(pd_label)
        continue

    # Quality check
    try:
        img = row['image']
        if img is None:
            bad_images += 1
            continue
        img_rgb = img.convert('RGB')
        w, h = img_rgb.size
        if w < 32 or h < 32:
            bad_images += 1
            continue
    except Exception:
        bad_images += 1
        continue

    pv_name = PLANTDOC_TO_PLANTVILLAGE[pd_label]
    class_id = CLASS_TO_ID[pv_name]

    # Normalize split
    split = str(row.get('split', 'train')).lower()
    if split in ('test', 'testing'):
        split = 'test'
    else:
        split = 'train'

    valid_rows.append((idx, class_id, split))

print(f'\\n✅ Valid images: {len(valid_rows)}')
print(f'❌ Bad/tiny images removed: {bad_images}')
print(f'❌ Excluded classes ({len(excluded_classes)}): {sorted(excluded_classes)}')

# ── Step 2: Separate by original split ──
split_rows = {'train': [], 'val': [], 'test': []}
for src_idx, class_id, split in valid_rows:
    split_rows[split].append((src_idx, class_id))

# ── Step 3: Create validation set from train (15%) ──
train_labels = [cid for _, cid in split_rows['train']]
split_rows['train'], split_rows['val'] = train_test_split(
    split_rows['train'],
    test_size=0.15,
    random_state=SEED,
    shuffle=True,
    stratify=train_labels,
)

for split, rows in split_rows.items():
    counts = collections.Counter(cid for _, cid in rows)
    print(f'{split}: {len(rows)} images, per-class min/max: '
          f'{min(counts.values()) if counts else 0}/{max(counts.values()) if counts else 0}')

if any(len(split_rows[s]) == 0 for s in ('train', 'val', 'test')):
    raise RuntimeError('All splits must be non-empty')
""")

# ═══════════════════════════════════════════════════════════════
# CELL 5: DATASET + AUGMENTATION
# ═══════════════════════════════════════════════════════════════
md("""## 4. Dataset, augmentation et DataLoaders

L'augmentation est plus agressive que pour PlantVillage car PlantDoc a beaucoup moins d'images.
On ajoute des rotations, flips, changements de couleur pour compenser.
""")

code("""import torch
from torch.utils.data import Dataset, DataLoader, WeightedRandomSampler
import torchvision.transforms.functional as TF

class PlantDocDataset(Dataset):
    def __init__(self, hf_dataset, rows, training=False):
        self.hf_dataset = hf_dataset
        self.rows = rows
        self.training = training

    def __len__(self):
        return len(self.rows)

    def __getitem__(self, position):
        source_index, class_id = self.rows[position]
        image = self.hf_dataset[source_index]['image'].convert('RGB')
        image = TF.resize(image, [IMAGE_SIZE, IMAGE_SIZE], antialias=True)
        if self.training:
            # More aggressive augmentation for small dataset
            if random.random() < 0.5:
                image = TF.hflip(image)
            if random.random() < 0.3:
                image = TF.vflip(image)
            if random.random() < 0.4:
                angle = random.uniform(-15, 15)
                image = TF.rotate(image, angle)
            if random.random() < 0.4:
                image = TF.adjust_brightness(image, random.uniform(0.7, 1.3))
            if random.random() < 0.4:
                image = TF.adjust_contrast(image, random.uniform(0.7, 1.3))
            if random.random() < 0.3:
                image = TF.adjust_saturation(image, random.uniform(0.7, 1.3))
        tensor = TF.to_tensor(image)
        tensor = TF.normalize(tensor, [0.485, 0.456, 0.406], [0.229, 0.224, 0.225])
        return tensor, torch.tensor(class_id, dtype=torch.long)

def seed_worker(worker_id):
    worker_seed = torch.initial_seed() % (2 ** 32)
    np.random.seed(worker_seed)
    random.seed(worker_seed)

# Class weights for imbalanced classes
train_counts = np.bincount(
    [cid for _, cid in split_rows['train']], minlength=NUM_CLASSES
).astype(np.float64)
class_weights = train_counts.sum() / np.maximum(train_counts * NUM_CLASSES, 1.0)
sample_weights = [class_weights[cid] for _, cid in split_rows['train']]
sampler = WeightedRandomSampler(sample_weights, num_samples=len(sample_weights), replacement=True)
generator = torch.Generator().manual_seed(SEED)

train_dataset = PlantDocDataset(source, split_rows['train'], training=True)
val_dataset = PlantDocDataset(source, split_rows['val'])
test_dataset = PlantDocDataset(source, split_rows['test'])

loaders = {
    'train': DataLoader(train_dataset, batch_size=BATCH_SIZE, sampler=sampler,
                       num_workers=NUM_WORKERS, pin_memory=True,
                       persistent_workers=NUM_WORKERS > 0, worker_init_fn=seed_worker,
                       generator=generator, drop_last=True),
    'val': DataLoader(val_dataset, batch_size=BATCH_SIZE, shuffle=False,
                     num_workers=NUM_WORKERS, pin_memory=True,
                     persistent_workers=NUM_WORKERS > 0),
    'test': DataLoader(test_dataset, batch_size=BATCH_SIZE, shuffle=False,
                      num_workers=NUM_WORKERS, pin_memory=True,
                      persistent_workers=NUM_WORKERS > 0),
}
print({name: len(loader.dataset) for name, loader in loaders.items()})
""")

# ═══════════════════════════════════════════════════════════════
# CELL 6: MODEL SETUP
# ═══════════════════════════════════════════════════════════════
md("""## 5. Charger le modèle (transfer learning depuis PlantVillage)

On charge le backbone ConvNeXt-Tiny entraîné sur PlantVillage (99.8% accuracy).
On remplace la tête de classification (38 → 14 classes) et on fine-tune sur PlantDoc.

**Stratégie en 2 phases :**
- Phase 1 (HEAD_EPOCHS) : backbone gelé, on entraîne seulement la nouvelle tête
- Phase 2 : tout le modèle est dégelé avec un learning rate plus bas pour le backbone
""")

code("""import torch.nn as nn
from torchvision.models import convnext_tiny, ConvNeXt_Tiny_Weights

device = torch.device('cuda' if torch.cuda.is_available() else 'cpu')

# Build ConvNeXt-Tiny
model = convnext_tiny(weights=ConvNeXt_Tiny_Weights.DEFAULT)

# ── Transfer learning: load PlantVillage backbone weights ──
if PV_MODEL_PATH.exists():
    pv_state = torch.load(PV_MODEL_PATH, map_location='cpu')
    # Load all weights except the final classifier layer
    pv_model_state = pv_state['model']
    # Filter out classifier weights (they have 38 classes, we need NUM_CLASSES)
    backbone_state = {k: v for k, v in pv_model_state.items()
                      if not k.startswith('classifier.2.')}
    model.load_state_dict(backbone_state, strict=False)
    print(f'✅ Loaded PlantVillage backbone from: {PV_MODEL_PATH}')
    print(f'   PlantVillage best val accuracy: {pv_state.get("best_val_acc", "?"):.4f}')
else:
    print('⚠️ PlantVillage model not found, using ImageNet pretrained weights')

# Replace classifier head: 38 classes → NUM_CLASSES (14)
model.classifier[-1] = nn.Linear(model.classifier[-1].in_features, NUM_CLASSES)
model.to(device)

criterion = nn.CrossEntropyLoss(weight=torch.from_numpy(class_weights).float().to(device))

def set_backbone_training(model, enabled):
    for parameter in model.features.parameters():
        parameter.requires_grad = enabled

set_backbone_training(model, False)

def build_optimizer(fine_tuning):
    if fine_tuning:
        set_backbone_training(model, True)
        return torch.optim.AdamW([
            {'params': model.features.parameters(), 'lr': 5e-5},
            {'params': model.classifier.parameters(), 'lr': 5e-4},
        ], weight_decay=1e-4)
    set_backbone_training(model, False)
    return torch.optim.AdamW(
        (p for p in model.parameters() if p.requires_grad),
        lr=1e-3, weight_decay=1e-4,
    )

optimizer = build_optimizer(False)
scheduler = torch.optim.lr_scheduler.CosineAnnealingLR(optimizer, T_max=MAX_EPOCHS)
scaler = torch.amp.GradScaler('cuda', enabled=device.type == 'cuda')

def save_checkpoint(next_epoch, best_val_acc, history, global_step, name='latest.pt'):
    payload = {
        'next_epoch': next_epoch,
        'best_val_acc': best_val_acc,
        'history': history,
        'global_step': global_step,
        'backbone': BACKBONE,
        'model': model.state_dict(),
        'optimizer': optimizer.state_dict(),
        'scheduler': scheduler.state_dict(),
        'scaler': scaler.state_dict(),
        'class_names': CLASS_NAMES,
        'config': {
            'image_size': IMAGE_SIZE,
            'normalization_mean': [0.485, 0.456, 0.406],
            'normalization_std': [0.229, 0.224, 0.225],
            'dataset': DATASET_ID,
            'num_classes': NUM_CLASSES,
        },
    }
    tmp = RUN_ROOT / f'.{name}.tmp'
    torch.save(payload, tmp)
    tmp.replace(RUN_ROOT / name)

# ── Resume from checkpoint if exists ──
history = []
best_val_acc = -1.0
global_step = 0
start_epoch = 0
latest = RUN_ROOT / 'latest.pt'
if latest.exists():
    state = torch.load(latest, map_location=device)
    if state.get('class_names') == CLASS_NAMES:
        model.load_state_dict(state['model'])
        history = state.get('history', [])
        best_val_acc = state.get('best_val_acc', -1.0)
        global_step = state.get('global_step', 0)
        start_epoch = state.get('next_epoch', 0)
        fine_tuning = start_epoch >= HEAD_EPOCHS
        optimizer = build_optimizer(fine_tuning)
        scheduler = torch.optim.lr_scheduler.CosineAnnealingLR(
            optimizer, T_max=max(MAX_EPOCHS - start_epoch, 1))
        scaler = torch.amp.GradScaler('cuda', enabled=device.type == 'cuda')
        optimizer.load_state_dict(state['optimizer'])
        scheduler.load_state_dict(state['scheduler'])
        scaler.load_state_dict(state['scaler'])
        print(f'Resuming epoch {start_epoch + 1}; best val accuracy={best_val_acc:.4f}')
    else:
        print('Checkpoint class list mismatch, starting fresh')
else:
    print(f'Starting fresh; backbone frozen for first {HEAD_EPOCHS} epochs')

print(device, f'{sum(p.numel() for p in model.parameters()) / 1e6:.1f}M params')
""")

# ═══════════════════════════════════════════════════════════════
# CELL 7: TRAIN
# ═══════════════════════════════════════════════════════════════
md("""## 6. Entraînement

Même boucle que le notebook PlantVillage :
- Phase 1 : backbone gelé, on entraîne la tête
- Phase 2 : tout dégelé, fine-tuning complet
- Checkpoints après chaque époque + résumé automatique
""")

code("""from tqdm.auto import tqdm

session_deadline = time.time() + MAX_MINUTES_PER_SESSION * 60
current_epoch = start_epoch
stage_initialized = start_epoch >= HEAD_EPOCHS

try:
    for epoch in range(start_epoch, MAX_EPOCHS):
        current_epoch = epoch
        if epoch == HEAD_EPOCHS and not stage_initialized:
            optimizer = build_optimizer(fine_tuning=True)
            scheduler = torch.optim.lr_scheduler.CosineAnnealingLR(
                optimizer, T_max=max(MAX_EPOCHS - epoch, 1))
            stage_initialized = True

        model.train()
        running_loss = 0.0
        progress = tqdm(loaders['train'], desc=f'Epoch {epoch + 1}/{MAX_EPOCHS}')
        for images, labels in progress:
            if time.time() >= session_deadline:
                save_checkpoint(epoch, best_val_acc, history, global_step)
                print('Session time limit reached; resume later from latest.pt.')
                raise TimeoutError

            images = images.to(device, non_blocking=True)
            labels = labels.to(device, non_blocking=True)
            optimizer.zero_grad(set_to_none=True)
            with torch.autocast(device_type=device.type, dtype=torch.float16,
                                enabled=device.type == 'cuda'):
                logits = model(images)
                loss = criterion(logits, labels)
            scaler.scale(loss).backward()
            scaler.step(optimizer)
            scaler.update()
            running_loss += loss.item()
            global_step += 1
            progress.set_postfix(loss=f'{loss.item():.4f}')
            if global_step % CHECKPOINT_EVERY_STEPS == 0:
                save_checkpoint(epoch, best_val_acc, history, global_step)

        # ── Validation ──
        model.eval()
        correct = total = 0
        val_loss = 0.0
        with torch.no_grad():
            for images, labels in loaders['val']:
                images = images.to(device, non_blocking=True)
                labels = labels.to(device, non_blocking=True)
                with torch.autocast(device_type=device.type, dtype=torch.float16,
                                    enabled=device.type == 'cuda'):
                    logits = model(images)
                    val_loss += criterion(logits, labels).item()
                correct += (logits.argmax(1) == labels).sum().item()
                total += labels.numel()

        val_acc = correct / max(total, 1)
        row = {
            'epoch': epoch + 1,
            'train_loss': running_loss / max(len(loaders['train']), 1),
            'val_loss': val_loss / max(len(loaders['val']), 1),
            'val_accuracy': val_acc,
        }
        history.append(row)
        scheduler.step()

        save_checkpoint(epoch + 1, max(best_val_acc, val_acc), history, global_step)
        if val_acc > best_val_acc:
            best_val_acc = val_acc
            save_checkpoint(epoch + 1, best_val_acc, history, global_step, 'best.pt')
        print(row)

except TimeoutError:
    pass
except KeyboardInterrupt:
    save_checkpoint(current_epoch, best_val_acc, history, global_step)
    raise

print(f'Completed through epoch {history[-1]["epoch"] if history else start_epoch}.')
""")

# ═══════════════════════════════════════════════════════════════
# CELL 8: HISTORY PLOTS
# ═══════════════════════════════════════════════════════════════
code("""import matplotlib.pyplot as plt

if history:
    history_df = pd.DataFrame(history)
    display(history_df)
    history_df.to_csv(RUN_ROOT / 'history.csv', index=False)

    fig, (ax1, ax2) = plt.subplots(1, 2, figsize=(14, 5))
    history_df.plot(x='epoch', y=['train_loss', 'val_loss'], marker='o', ax=ax1)
    ax1.set_title('Loss (train vs validation)'); ax1.grid()
    history_df.plot(x='epoch', y='val_accuracy', marker='o', ylim=(0, 1), ax=ax2)
    ax2.set_title('Validation Accuracy'); ax2.grid()
    plt.tight_layout(); plt.show()
else:
    print('No completed epoch yet. Rerun the training cell.')
""")

# ═══════════════════════════════════════════════════════════════
# CELL 9: TEST + METRICS
# ═══════════════════════════════════════════════════════════════
md("""## 7. Test et métriques

On évalue le meilleur modèle sur le jeu de test PlantDoc (jamais vu pendant l'entraînement).
""")

code("""from sklearn.metrics import classification_report, confusion_matrix, top_k_accuracy_score
import seaborn as sns

best = RUN_ROOT / 'best.pt'
if not best.exists():
    raise FileNotFoundError('No best.pt yet; complete at least one validation epoch')
state = torch.load(best, map_location=device)
model.load_state_dict(state['model'])
model.eval()

all_labels = []
all_predictions = []
all_probabilities = []
with torch.no_grad():
    for images, labels in tqdm(loaders['test'], desc='test'):
        images = images.to(device)
        with torch.autocast(device_type=device.type, dtype=torch.float16,
                            enabled=device.type == 'cuda'):
            logits = model(images)
        probs = logits.float().softmax(1).cpu().numpy()
        all_probabilities.append(probs)
        all_predictions.append(probs.argmax(1))
        all_labels.append(labels.numpy())

y_true = np.concatenate(all_labels)
y_pred = np.concatenate(all_predictions)
y_score = np.concatenate(all_probabilities)

top1 = (y_true == y_pred).mean()
top3 = top_k_accuracy_score(y_true, y_score, k=3, labels=np.arange(NUM_CLASSES))

print('=' * 70)
print('RÉSULTATS — ConvNeXt-Tiny fine-tuné sur PlantDoc')
print('=' * 70)
print(f'\\n🎯 Top-1 Accuracy: {top1:.4f} ({top1*100:.1f}%)')
print(f'🎯 Top-3 Accuracy: {top3:.4f} ({top3*100:.1f}%)')
print()
print(classification_report(y_true, y_pred, target_names=CLASS_NAMES, digits=4, zero_division=0))

# Confusion matrix
matrix = confusion_matrix(y_true, y_pred)
short_names = [n.replace('___', '\\n').replace('_(maize)', '').replace('Corn\\n', 'Corn\\n')
               for n in CLASS_NAMES]
plt.figure(figsize=(14, 12))
sns.heatmap(matrix, annot=True, fmt='d', cmap='Blues',
            xticklabels=short_names, yticklabels=short_names)
plt.xticks(rotation=45, ha='right', fontsize=9)
plt.yticks(rotation=0, fontsize=9)
plt.xlabel('Prédit'); plt.ylabel('Vrai')
plt.title('Matrice de confusion — ConvNeXt sur PlantDoc')
plt.tight_layout()
plt.savefig(RUN_ROOT / 'confusion_matrix.png', dpi=150)
plt.show()

# Save metrics
(RUN_ROOT / 'test_metrics.json').write_text(json.dumps({
    'top1_accuracy': float(top1),
    'top3_accuracy': float(top3),
    'backbone': BACKBONE,
    'dataset': DATASET_ID,
    'class_names': CLASS_NAMES,
}, indent=2) + '\\n')
""")

# ═══════════════════════════════════════════════════════════════
# CELL 10: EXPORT
# ═══════════════════════════════════════════════════════════════
md("## 8. Export du modèle")

code("""import zipfile

model.eval().cpu()
example = torch.zeros(1, 3, IMAGE_SIZE, IMAGE_SIZE)
with torch.no_grad():
    traced = torch.jit.trace(model, example)
traced.save(str(RUN_ROOT / 'plantdoc_classifier.ts'))

(RUN_ROOT / 'model_config.json').write_text(json.dumps({
    'task': 'crop_disease_classification',
    'backbone': BACKBONE,
    'input_size': [IMAGE_SIZE, IMAGE_SIZE],
    'normalization_mean': [0.485, 0.456, 0.406],
    'normalization_std': [0.229, 0.224, 0.225],
    'class_names': CLASS_NAMES,
    'dataset': DATASET_ID,
    'license': 'CC BY 4.0 (PlantDoc)',
}, indent=2) + '\\n')

torch.save(model.state_dict(), RUN_ROOT / 'plantdoc_classifier_state_dict.pt')

try:
    torch.onnx.export(model, example, str(RUN_ROOT / 'plantdoc_classifier.onnx'),
                      input_names=['image'], output_names=['logits'],
                      dynamic_axes={'image': {0: 'batch'}, 'logits': {0: 'batch'}},
                      opset_version=17, do_constant_folding=True)
except Exception as e:
    print('ONNX export skipped:', e)

package = WORK_ROOT / f'plantdoc_{BACKBONE}_package.zip'
with zipfile.ZipFile(package, 'w', compression=zipfile.ZIP_DEFLATED) as archive:
    for name in ('plantdoc_classifier.ts', 'plantdoc_classifier_state_dict.pt',
                 'plantdoc_classifier.onnx', 'model_config.json', 'best.pt',
                 'latest.pt', 'history.csv', 'test_metrics.json', 'confusion_matrix.png'):
        path = RUN_ROOT / name
        if path.exists():
            archive.write(path, name)
print('✅ Export package:', package)
""")

# ═══════════════════════════════════════════════════════════════
# CELL 11: SAMPLE PREDICTIONS
# ═══════════════════════════════════════════════════════════════
md("## 9. Exemples de prédictions")

code("""# Show sample correct and incorrect predictions
model.to(device)
model.eval()

correct_idx = [i for i in range(len(y_true)) if y_true[i] == y_pred[i]]
wrong_idx = [i for i in range(len(y_true)) if y_true[i] != y_pred[i]]

print(f'✅ Correctes: {len(correct_idx)} ({len(correct_idx)/len(y_true)*100:.1f}%)')
print(f'❌ Incorrectes: {len(wrong_idx)} ({len(wrong_idx)/len(y_true)*100:.1f}%)')

def show_preds(indices, title, n=8):
    if not indices:
        return
    sample = random.sample(indices, min(n, len(indices)))
    fig, axes = plt.subplots(2, min(4, len(sample)), figsize=(16, 8))
    if len(sample) <= 4:
        axes = axes.reshape(1, -1) if len(sample) > 1 else np.array([[axes]])
    fig.suptitle(title, fontsize=14)
    for ax, i in zip(axes.flat, sample):
        # i is an index into the test set predictions
        test_row = split_rows['test'][i]
        img = source[test_row[0]]['image'].convert('RGB')
        ax.imshow(img)
        true_name = CLASS_NAMES[y_true[i]].split('___')[-1]
        pred_name = CLASS_NAMES[y_pred[i]].split('___')[-1]
        conf = y_score[i][y_pred[i]] * 100
        color = 'green' if y_true[i] == y_pred[i] else 'red'
        ax.set_title(f'Vrai: {true_name}\\nPrédit: {pred_name} ({conf:.0f}%)',
                     fontsize=8, color=color)
        ax.axis('off')
    for ax in axes.flat[len(sample):]:
        ax.axis('off')
    plt.tight_layout()
    plt.show()

show_preds(correct_idx, '✅ Prédictions correctes')
show_preds(wrong_idx, '❌ Prédictions incorrectes')
""")

# ═══════════════════════════════════════════════════════════════
# CONCLUSION
# ═══════════════════════════════════════════════════════════════
md("""## 10. Conclusion

### Ce notebook a fait :
1. ✅ Chargé PlantDoc (2 578 images terrain)
2. ✅ Mappé et nettoyé les données (14 classes utiles, ~1 395 images)
3. ✅ Séparé en train/val/test
4. ✅ Chargé le backbone ConvNeXt pré-entraîné sur PlantVillage
5. ✅ Fine-tuné sur PlantDoc (images terrain)
6. ✅ Testé et évalué avec accuracy, confusion matrix, rapport par classe
7. ✅ Exporté le modèle

### Pour le rapport
- Comparer les résultats **PlantVillage** (99.8%) vs **PlantDoc** (voir ci-dessus)
- Le fine-tuning sur des images terrain améliore la robustesse du modèle
- Citer les classes les plus difficiles (confusion matrix)
""")

# ═══════════════════════════════════════════════════════════════
# BUILD NOTEBOOK
# ═══════════════════════════════════════════════════════════════
nb = {
    "nbformat": 4, "nbformat_minor": 5,
    "metadata": {
        "accelerator": "GPU",
        "colab": {"provenance": [], "gpuType": "T4"},
        "kernelspec": {"display_name": "Python 3", "name": "python3"},
        "language_info": {"name": "python", "version": "3.10"}
    },
    "cells": cells,
}

out = Path(__file__).resolve().parent.parent / "notebooks" / "10_colab_plantdoc_classifier.ipynb"
out.write_text(json.dumps(nb, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
print(f"Created: {out}")
print(f"Cells: {len(cells)}")
