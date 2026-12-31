# Bitácora de triatlón sprint

Registro de entrenamiento de natación, bici y carrera para un triatlón sprint el **4 de julio de 2027**.

**Página:** https://josedsantiago99.github.io/triatlon-sprint/

## Flujo de trabajo

`main` es la versión publicada. Los cambios de código entran con un pull request (PR):

```bash
git switch main && git pull          # 1. Partir de lo más reciente
git switch -c nombre-de-la-rama      # 2. Crear una rama
git status                           # 3. Ver qué cambió
git add archivo1 archivo2            # 4. Elegir qué se guarda
git commit -m "Describe el cambio"   # 5. Guardar una versión
git push -u origin nombre-de-la-rama # 6. Subir la rama a GitHub
gh pr create                         # 7. Abrir el PR
```

Después se revisan las pruebas y el diff, se hace el merge en GitHub y se borra la rama.

## Uso local

```bash
python3 -m unittest discover tests            # Pruebas
python3 scripts/construir.py                  # Genera _site/
python3 -m http.server --directory _site 8000 # Abre http://localhost:8000
```

## Privacidad

Este repositorio es público. No incluyas ubicaciones ni datos de salud en archivos, issues o comentarios.
