"""Generate a ConvNeXt-Tiny version of notebook 07."""
import json
from pathlib import Path

SRC = Path("notebooks/07_colab_plantvillage_classifier.ipynb")
DST = Path("notebooks/09_colab_convnext_classifier.ipynb")

with open(SRC, "r", encoding="utf-8") as f:
    nb = json.load(f)

# --- Cell 0: Title ---
nb["cells"][0]["source"] = [
    "# PlantVillage disease classifier \u2014 ConvNeXt-Tiny\n",
    "\n",
    "This notebook trains a crop/disease classifier on every class in "
    "`geraldmc/plantvillage-full` using **ConvNeXt-Tiny** (a modern 2022 architecture).\n",
    "\n",
    "Free-Colab design:\n",
    "- checkpoints and exports are stored in Google Drive;\n",
    "- checkpoints are saved after every epoch and periodically during a long epoch;\n",
    "- rerunning setup and training resumes from `latest.pt`;\n",
    "- AMP, 224 px inputs, and the provided batch sizes reduce memory use.\n",
    "\n",
    "The class names and IDs are derived dynamically from PlantVillage metadata, "
    "sorted alphabetically, and saved in `model_config.json` and every checkpoint.",
]

# --- Cell 2: Config --- replace BACKBONE and simplify
nb["cells"][2]["source"] = [
    "\n",
    "from pathlib import Path\n",
    "import os, random, time, json, shutil, warnings\n",
    "import numpy as np\n",
    "import pandas as pd\n",
    "import torch\n",
    "from PIL import Image\n",
    "\n",
    "DATASET_ID = 'geraldmc/plantvillage-full'\n",
    "\n",
    "# ====== CHANGED: ConvNeXt-Tiny instead of MobileNet/ResNet ======\n",
    "BACKBONE = 'convnext_tiny'\n",
    "\n",
    "SEED = 42\n",
    "IMAGE_SIZE = 224\n",
    "BATCH_SIZE = 32\n",
    "NUM_WORKERS = 2\n",
    "MAX_EPOCHS = 15\n",
    "HEAD_EPOCHS = 2\n",
    "MAX_MINUTES_PER_SESSION = 45\n",
    "CHECKPOINT_EVERY_STEPS = 200\n",
    "\n",
    "WORK_ROOT = Path('/content/drive/MyDrive/plant-disease/plantvillage_classifier')\n",
    "RUN_ROOT = WORK_ROOT / f'runs/{BACKBONE}'\n",
    "WORK_ROOT.mkdir(parents=True, exist_ok=True)\n",
    "RUN_ROOT.mkdir(parents=True, exist_ok=True)\n",
    "\n",
    "print('Run directory:', RUN_ROOT)\n",
]
nb["cells"][2]["outputs"] = []

# --- Cell 9: Model setup --- replace with ConvNeXt-Tiny
nb["cells"][9]["source"] = [
    "import torch.nn as nn\n",
    "import torchvision\n",
    "# ====== CHANGED: Import ConvNeXt-Tiny ======\n",
    "from torchvision.models import convnext_tiny, ConvNeXt_Tiny_Weights\n",
    "\n",
    "device = torch.device('cuda' if torch.cuda.is_available() else 'cpu')\n",
    "\n",
    "# ====== CHANGED: Use ConvNeXt-Tiny ======\n",
    "model = convnext_tiny(weights=ConvNeXt_Tiny_Weights.DEFAULT)\n",
    "model.classifier[-1] = nn.Linear(model.classifier[-1].in_features, len(CLASS_NAMES))\n",
    "model.to(device)\n",
    "\n",
    "criterion = nn.CrossEntropyLoss(weight=torch.from_numpy(class_weights).float().to(device))\n",
    "\n",
    "# ====== CHANGED: ConvNeXt uses .features (backbone) and .classifier (head) ======\n",
    "def set_backbone_training(model, enabled):\n",
    "    for parameter in model.features.parameters():\n",
    "        parameter.requires_grad = enabled\n",
    "\n",
    "set_backbone_training(model, False)\n",
    "\n",
    "def build_optimizer(fine_tuning):\n",
    "    if fine_tuning:\n",
    "        set_backbone_training(model, True)\n",
    "        backbone_parameters = model.features.parameters()\n",
    "        head_parameters = model.classifier.parameters()\n",
    "        return torch.optim.AdamW([\n",
    "            {'params': backbone_parameters, 'lr': 1e-4},\n",
    "            {'params': head_parameters, 'lr': 1e-3},\n",
    "        ], weight_decay=1e-4)\n",
    "\n",
    "    set_backbone_training(model, False)\n",
    "    return torch.optim.AdamW(\n",
    "        (parameter for parameter in model.parameters() if parameter.requires_grad),\n",
    "        lr=1e-3,\n",
    "        weight_decay=1e-4,\n",
    "    )\n",
    "\n",
    "optimizer = build_optimizer(False)\n",
    "scheduler = torch.optim.lr_scheduler.CosineAnnealingLR(optimizer, T_max=MAX_EPOCHS)\n",
    "scaler = torch.amp.GradScaler('cuda', enabled=device.type == 'cuda')\n",
    "\n",
    "def save_checkpoint(next_epoch, best_val_acc, history, global_step, name='latest.pt'):\n",
    "    payload = {\n",
    "        'next_epoch': next_epoch,\n",
    "        'best_val_acc': best_val_acc,\n",
    "        'history': history,\n",
    "        'global_step': global_step,\n",
    "        'backbone': BACKBONE,\n",
    "        'model': model.state_dict(),\n",
    "        'optimizer': optimizer.state_dict(),\n",
    "        'scheduler': scheduler.state_dict(),\n",
    "        'scaler': scaler.state_dict(),\n",
    "        'class_names': CLASS_NAMES,\n",
    "        'config': {\n",
    "            'image_size': IMAGE_SIZE,\n",
    "            'normalization_mean': [0.485, 0.456, 0.406],\n",
    "            'normalization_std': [0.229, 0.224, 0.225],\n",
    "            'dataset': DATASET_ID,\n",
    "            'num_classes': len(CLASS_NAMES),\n",
    "        },\n",
    "    }\n",
    "    temporary = RUN_ROOT / f'.{name}.tmp'\n",
    "    torch.save(payload, temporary)\n",
    "    temporary.replace(RUN_ROOT / name)\n",
    "\n",
    "history = []\n",
    "best_val_acc = -1.0\n",
    "global_step = 0\n",
    "start_epoch = 0\n",
    "latest = RUN_ROOT / 'latest.pt'\n",
    "if latest.exists():\n",
    "    state = torch.load(latest, map_location=device)\n",
    "    if state.get('backbone') != BACKBONE:\n",
    "        raise RuntimeError(f\"Checkpoint backbone {state.get('backbone')} != selected {BACKBONE}\")\n",
    "    if state.get('class_names') != CLASS_NAMES:\n",
    "        raise RuntimeError('Checkpoint class taxonomy differs from this dataset run')\n",
    "\n",
    "    model.load_state_dict(state['model'])\n",
    "    history = state.get('history', [])\n",
    "    best_val_acc = state.get('best_val_acc', -1.0)\n",
    "    global_step = state.get('global_step', 0)\n",
    "    start_epoch = state.get('next_epoch', 0)\n",
    "\n",
    "    fine_tuning = start_epoch >= HEAD_EPOCHS\n",
    "    optimizer = build_optimizer(fine_tuning)\n",
    "    scheduler = torch.optim.lr_scheduler.CosineAnnealingLR(\n",
    "        optimizer,\n",
    "        T_max=max(MAX_EPOCHS - start_epoch, 1),\n",
    "    )\n",
    "    scaler = torch.amp.GradScaler('cuda', enabled=device.type == 'cuda')\n",
    "\n",
    "    optimizer.load_state_dict(state['optimizer'])\n",
    "    scheduler.load_state_dict(state['scheduler'])\n",
    "    scaler.load_state_dict(state['scaler'])\n",
    "    print(f'Resuming epoch {start_epoch + 1}; best val accuracy={best_val_acc:.4f}')\n",
    "else:\n",
    "    print(f'Starting pretrained {BACKBONE}; backbone frozen for the first {HEAD_EPOCHS} epochs')\n",
    "\n",
    "print(device, f'{sum(p.numel() for p in model.parameters()) / 1e6:.1f}M parameters')\n",
]
nb["cells"][9]["outputs"] = []

# --- Update metadata ---
nb["metadata"]["colab"]["name"] = "09_colab_convnext_classifier.ipynb"

# --- Clear all outputs ---
for cell in nb["cells"]:
    if cell.get("cell_type") == "code":
        cell["outputs"] = []
        cell["execution_count"] = None

# --- Save ---
with open(DST, "w", encoding="utf-8") as f:
    json.dump(nb, f, indent=1, ensure_ascii=False)

print(f"OK: {DST} created!")
