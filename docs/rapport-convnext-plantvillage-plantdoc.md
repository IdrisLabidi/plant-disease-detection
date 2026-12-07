# Dossier technique & bilan expérimental : Classification des maladies des plantes avec ConvNeXt-Tiny (PlantVillage & PlantDoc)

Ce document présente la démarche complète suivie pour entraîner, régulariser, comparer et tester des modèles **ConvNeXt-Tiny** entre des données de laboratoire (**PlantVillage**, Notebook 09) et des photos prises en conditions réelles (**PlantDoc**, Notebook 10 et Notebook de test croisé).

---

## 1. Vue d'ensemble de la démarche

L'objectif du travail était de répondre à une question centrale en vision par ordinateur appliquée à l'agriculture :

> **Un modèle presque parfait sur des images de laboratoire (PlantVillage) reste-t-il fiable sur de vraies photos prises sur le terrain (PlantDoc), et comment l'améliorer ?**

Pour y répondre rigoureusement, la démarche s'est articulée en **4 étapes expérimentales** :

1. **Expérience 1 — Modèle Laboratoire (`09_colab_convnext_classifier`)** : entraînement de `convnext_tiny` sur **PlantVillage** (grand dataset contrôlé, 38 classes) pour établir une référence maximale en laboratoire.
2. **Expérience 2 — Test croisé « Lab-to-Field » (`10_colab_test_on_plantdoc`)** : évaluation directe du modèle PlantVillage **sans réentraînement** sur le split test officiel de **PlantDoc** (124 photos réelles) pour mesurer objectivement la perte de performance sur le terrain.
3. **Expérience 3 — Fine-tuning Terrain (`10_colab_plantdoc_classifier` : `baseline` puis `tuned`)** : entraînement sur **PlantDoc** en deux configurations contrôlées pour comparer un apprentissage standard (`baseline`) face à une version régularisée (`tuned`) conçue pour un petit jeu de données terrain.
4. **Expérience 4 — Validation locale en TorchScript (`.ts`)** : export des modèles finaux (`plantvillage_classifier.ts` et `plantdoc_classifier.ts`) et tests d'inférence locale avec `scripts/infer_plantvillage.py` sur des images externes.

---

## 2. Analyse des datasets : taille, nombre de plantes et de classes

| Caractéristique | PlantVillage (`geraldmc/plantvillage-full`) | PlantDoc (`geraldmc/plantdoc-full`) |
| :--- | :--- | :--- |
| **Type d'images** | Images de **laboratoire** (feuilles isolées, fond uni, éclairage uniforme) | Images **terrain** collectées sur Internet (arrière-plans complexes, lumière naturelle, angles variés) |
| **Volume brut** | **54 304 images** | **2 578 images** (28 étiquettes brutes) |
| **Volume utilisé après nettoyage** | **54 304 images** | **1 385 images** |
| **Découpage (`train / val / test`)** | **`36 852 / 6 504 / 10 948`** | **`1 071 / 190 / 124`** (split test officiel conservé) |
| **Nombre de plantes** | **14 plantes** | **3 plantes** (après alignement avec PlantVillage) |
| **Nombre de classes** | **38 classes** | **14 classes** |

### Est-ce beaucoup ou peu ?

- **PlantVillage (54 304 images / 14 plantes / 38 classes)** :
  - C'est un **grand dataset** en volume (~1 400 images en moyenne par classe).
  - **Plantes couvertes (14)** : Pomme (`Apple`), Myrtille (`Blueberry`), Cerise (`Cherry`), Maïs (`Corn`), Raisin (`Grape`), Orange (`Orange`), Pêche (`Peach`), Poivron (`Pepper,_bell`), Pomme de terre (`Potato`), Framboise (`Raspberry`), Soja (`Soybean`), Courge (`Squash`), Fraise (`Strawberry`), Tomate (`Tomato`).
  - **Limite majeure** : sa diversité de contexte est faible (fonds gris/noirs uniformes), ce qui facilite un score proche de 100 % en laboratoire mais expose au **biais de domaine** hors laboratoire.

- **PlantDoc (1 385 images retenues / 3 plantes / 14 classes)** :
  - Sur les 28 classes brutes de PlantDoc, **13 classes** ont été exclues faute de correspondance exacte dans le mapping cible (ex. `Potato leaf early blight`, `Bell_pepper leaf`, `grape leaf`, etc.) ainsi que `Tomato two spotted spider mites leaf` (seulement **2 images**, inutilisable statistiquement).
  - **Plantes et classes retenues (14 classes sur 3 plantes)** :
    - **Pomme (3 classes)** : `Apple___Apple_scab`, `Apple___Cedar_apple_rust`, `Apple___healthy`.
    - **Maïs (3 classes)** : `Corn_(maize)___Cercospora_leaf_spot Gray_leaf_spot`, `Corn_(maize)___Common_rust_`, `Corn_(maize)___Northern_Leaf_Blight`.
    - **Tomate (8 classes)** : `Tomato___Bacterial_spot`, `Tomato___Early_blight`, `Tomato___Late_blight`, `Tomato___Leaf_Mold`, `Tomato___Septoria_leaf_spot`, `Tomato___Tomato_Yellow_Leaf_Curl_Virus`, `Tomato___Tomato_mosaic_virus`, `Tomato___healthy`.
  - **Est-ce peu ? Oui, c'est un très petit dataset** (`1 071` images d'entraînement pour 14 classes, et seulement `124` images de test, soit 4 à 12 images par classe). Il est trop petit pour entraîner un réseau de neurones à partir de zéro, ce qui justifie pleinement le **Transfer Learning** depuis ImageNet, l'équilibrage par poids de classes et la régularisation.

---

## 3. Architecture et choix techniques

- **Backbone** : `convnext_tiny` (`27,8 millions` de paramètres), initialisé avec les poids pré-entraînés **ImageNet**.
- **Prétraitement commun** : redimensionnement `224 × 224` RGB, normalisation ImageNet (`mean = [0.485, 0.456, 0.406]`, `std = [0.229, 0.224, 0.225]`).
- **Entraînement en 2 phases** :
  1. **Phase tête seule (`HEAD_EPOCHS`)** : on gèle le backbone et on entraîne uniquement la nouvelle couche linéaire finale (`2` époques sur PlantVillage et `tuned`, `3` sur `baseline`).
  2. **Phase fine-tuning complet** : on dégèle tout le réseau pour adapter les filtres visuels aux lésions foliaires.
- **Format de déploiement** : export en **TorchScript (`.ts`)** + **`model_config.json`** pour un chargement autonome sans dépendre des poids bruts `.pt` en production.

### Pourquoi avoir exécuté PlantDoc deux fois : `baseline` vs `tuned` ?

Exécuter le Notebook 10 avec deux réglages sur exactement les mêmes données (`1 071 train / 190 val / 124 test`) constitue une **comparaison contrôlée (ablation)** permettant d'observer l'effet réel de la régularisation sur un petit jeu de données terrain :

| Paramètre | `baseline` | `tuned` | Rôle du changement dans `tuned` |
| :--- | :---: | :---: | :--- |
| **`MAX_EPOCHS`** | `20` | `10` | Éviter de continuer à mémoriser les images d'entraînement trop longtemps |
| **`HEAD_EPOCHS`** | `3` | `2` | Passer plus tôt au fine-tuning complet |
| **`USE_RRC` (`RandomResizedCrop`)** | `False` (simple resize) | `True` (`scale=(0.5, 1.0)`, `ratio=(0.85, 1.18)`) | Zoomer et recadrer aléatoirement pour forcer le modèle à regarder **la feuille** et ignorer le décor/arrière-plan |
| **`LABEL_SMOOTHING`** | `0.0` | `0.1` | Empêcher le modèle d'être surconfiant à 100 % sur un petit dataset terrain |

---

## 4. Résultats quantitatifs et comparaison globale

### 4.1 Tableau récapitulatif des 4 expériences

| Expérience | Modèle utilisé | Jeu d'évaluation | Test Top-1 | Test Top-3 | Macro-F1 | Époque du `best.pt` |
| :--- | :--- | :--- | :---: | :---: | :---: | :---: |
| **1. PlantVillage (labo → labo)** | Notebook 09 (`convnext_tiny`) | PlantVillage (`10 948` img, 38 classes) | **99,63 %** | **99,97 %** | **0,9954** | Époque 13 (`val_acc = 0,9988`) |
| **2. Test croisé (labo → terrain)** | Notebook 09 (sans réentraînement) | PlantDoc (`124` img, 38 classes) | **37,10 %** | **54,03 %** | `0,3608` | *(idem Notebook 09)* |
| **2 bis. Idem restreint aux 14 classes** | Notebook 09 (sorties filtrées sur 14 classes) | PlantDoc (`124` img, 14 classes) | **45,16 %** | — | `0,3892` | *(idem Notebook 09)* |
| **3. PlantDoc `baseline` (terrain → terrain)** | Notebook 10 (`baseline`) | PlantDoc (`124` img, 14 classes) | **66,13 %** (`82/124`) | **94,35 %** | `0,6444` | Époque 19 (`val_acc = 0,6895`) |
| **4. PlantDoc `tuned` (terrain → terrain)** | Notebook 10 (`tuned`) | PlantDoc (`124` img, 14 classes) | **66,13 %** (`82/124`) | **92,74 %** | **0,6474** | Époque 4 (`val_acc = 0,6895`) |

### 4.2 Effet de la régularisation : `baseline` vs `tuned`

- Sur **`baseline`**, la `train_loss` s'effondre jusqu'à **`0,0322`** à l'époque 20 pendant que la `val_loss` remonte après l'époque 6 (`0,9778` → `1,1384`) : **le modèle surapprend le jeu d'entraînement**.
- Sur **`tuned`**, le meilleur modèle est atteint dès l'**époque 4** (`val_acc = 0,6895`), la perte de validation reste stable autour de `1,45` (planifiée plus haut mathématiquement par `label_smoothing = 0.1`), avec un **Macro-F1 supérieur (`0,6474` vs `0,6444`)** et un net progrès sur la plante la plus difficile.

#### Précision par plante sur les 124 images test PlantDoc

| Plante | Images | `baseline` | `tuned` | Écart (`tuned - baseline`) |
| :--- | :---: | :---: | :---: | :---: |
| **Pomme (`Apple`)** | 29 | **86,2 %** | 82,8 % | −3,4 pts |
| **Maïs (`Corn`)** | 26 | **73,1 %** | 65,4 % | −7,7 pts |
| **Tomate (`Tomato`)** | 69 | 55,1 % | **59,4 %** | **+4,3 pts** |

#### Comparaison détaillée du F1-score par classe (124 images test PlantDoc)

| Classe | Support | Modèle 09 sur PlantDoc (sans fine-tuning) | Modèle 10 `baseline` | Modèle 10 `tuned` |
| :--- | :---: | :---: | :---: | :---: |
| `Apple___Apple_scab` | 10 | `0,5714` | **0,9000** | `0,8571` |
| `Apple___Cedar_apple_rust` | 10 | `0,3333` | **0,7368** | `0,7059` |
| `Apple___healthy` | 9 | `0,5714` | **0,9474** | **0,9474** |
| `Corn_(maize)___Cercospora_leaf_spot Gray_leaf_spot` | 4 | `0,2000` | **0,3636** | **0,3636** |
| `Corn_(maize)___Common_rust_` | 10 | `0,5000` | **0,9474** | `0,8571` |
| `Corn_(maize)___Northern_Leaf_Blight` | 12 | `0,5556` | **0,7273** | `0,6000` |
| `Tomato___Bacterial_spot` | 9 | **`0,0000`** | `0,4211` | **0,4762** |
| `Tomato___Early_blight` | 9 | **0,6667** | **0,6667** | `0,6000` |
| `Tomato___Late_blight` | 10 | `0,4375` | `0,7368` | **0,7778** |
| `Tomato___Leaf_Mold` | 6 | `0,2000` | `0,3158` | **0,4000** |
| `Tomato___Septoria_leaf_spot` | 11 | **0,6154** | `0,5833` | `0,5000` |
| `Tomato___Tomato_Yellow_Leaf_Curl_Virus` | 6 | `0,4000` | `0,7143` | **0,7273** |
| `Tomato___Tomato_mosaic_virus` | 10 | **`0,0000`** | `0,4615` | **0,5455** |
| `Tomato___healthy` | 8 | **`0,0000`** | `0,5000` | **0,7059** |

**Point frappant** : sans fine-tuning terrain, le modèle PlantVillage fait **0,0000 de F1** sur 3 classes de tomate (`Bacterial_spot`, `Tomato_mosaic_virus` et même `Tomato___healthy`), alors que le modèle PlantDoc `tuned` atteint respectivement **`0,4762`**, **`0,5455`** et **`0,7059`**.

---

## 5. Résultats des tests locaux en CLI (`infer_plantvillage.py`)

Tests exécutés en local (CPU) avec les exports TorchScript `.ts` sur des images externes placées dans `test_images/Note10Plantdoc/` :

| Image testée | Modèle 09 (`plantvillage_classifier.ts`) | Modèle 10 `tuned` (`plantdoc_classifier.ts`) | Constat |
| :--- | :--- | :--- | :--- |
| **`tomatoEarlyBright.jpg`** | **1er : `Grape___Black_rot` (`64,94 %`)** *(erreur d'espèce)*<br>2e : `Tomato___Early_blight` (`34,61 %`) | **1er : `Tomato___Early_blight` (`65,57 %`)**<br>2e : `Tomato___Bacterial_spot` (`12,73 %`)<br>3e : `Tomato___Septoria_leaf_spot` (`8,48 %`) | Le modèle PlantVillage confond l'image terrain avec du raisin ; **PlantDoc identifie la bonne maladie dès la 1re place** et reste 100 % sur la tomate dans son Top-5. |
| **`grayleafspotcorn.jpg`** | **1er : `Corn_(maize)___Cercospora_leaf_spot Gray_leaf_spot` (`99,70 %`)** | *(non exécuté dans la capture fournie)* | Reconnaissance directe très nette sur le maïs par le Modèle 09. |
| **`cedarapplerust.jpg`** | **1er : `Apple___Cedar_apple_rust` (`99,999 %`)** | *(non exécuté dans la capture fournie)* | Reconnaissance quasi certaine sur la rouille du pommier par le Modèle 09. |

### Ces résultats suffisent-ils ?

- **Pour prouver la performance scientifiquement** : 3 images manuelles ne suffisent jamais à elles seules, **mais combinées aux métriques complètes sur les jeux de test officiels (`10 948` images PlantVillage + `124` images PlantDoc), oui, votre validation est solide et complète.**
- **Pour illustrer la différence entre les deux modèles en démonstration** : le cas `tomatoEarlyBright.jpg` est **parfait**, car il démontre exactement sur un cas réel ce que prouve la statistique globale (`37,1 %` → `66,1 %`).
- *(Optionnel pour une démo orale irréprochable : lancer aussi `plantdoc_classifier.ts` sur `grayleafspotcorn.jpg` et `cedarapplerust.jpg`, plus 1 image de feuille saine comme `Tomato___healthy` ou `Apple___healthy`.)*

---

## 6. Conclusion générale

1. **Le modèle PlantVillage (Notebook 09)** obtient une précision exceptionnelle de **`99,63 %`** (`99,97 %` Top-3) sur des images de laboratoire et couvre **14 espèces / 38 classes**.
2. **Cependant, ce score ne se transfère pas tel quel sur le terrain** : testé sans adaptation sur les 124 photos réelles de PlantDoc, le modèle chute de **`99,63 %` à `37,10 %`** (**−62,5 points** ; `45,16 %` même en restreignant aux 14 classes), avec des échecs complets sur plusieurs maladies de la tomate — ce que confirme le test local où `tomatoEarlyBright.jpg` est confondue avec `Grape___Black_rot`.
3. **Le fine-tuning sur PlantDoc (Notebook 10)** permet de franchir le **« lab-to-field gap »** malgré un très petit dataset (`1 071` images d'entraînement) : la précision Top-1 sur terrain grimpe à **`66,13 %`** (**+29,0 points**) et la **Top-3 Accuracy atteint `92,74 %` (`tuned`) / `94,35 %` (`baseline`)**, ce qui signifie que dans plus de 9 cas sur 10, la bonne maladie figure dans les 3 premières propositions.
4. **Choix du modèle final recommandé** : entre `baseline` et `tuned`, la version **`tuned`** (`models/convnext_plantdoc/2026-12-05/plantdoc_classifier.ts`) est préférable pour la production sur Pomme/Maïs/Tomate car elle supprime le surapprentissage en moitié moins d'époques tout en améliorant le Macro-F1 (**`0,6474`**) et les résultats sur la tomate (**`59,4 %` vs `55,1 %`**). Pour les 11 autres espèces absentes de PlantDoc, le modèle **PlantVillage (`plantvillage_classifier.ts`)** reste nécessaire.
