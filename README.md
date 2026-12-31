# Bitácora de triatlón sprint

Registro de entrenamiento de natación, bici y carrera para un triatlón sprint el **4 de julio de 2027**.

**Página:** https://josedsantiago99.github.io/triatlon-sprint/

## Registrar una sesión

1. En la página, toca **Registrar sesión** (necesitas haber iniciado sesión en GitHub).
2. Llena el formulario: metros al nadar, kilómetros en bici y carrera.
3. La automatización guarda la sesión, responde con tu ritmo y cierra el issue.

- **Corregir:** edita el issue y la sesión se actualiza.
- **Eliminar:** borra el issue.
- **Combinada (bici y carrera):** envía un formulario por disciplina.

Solo se procesan los issues de `Josedsantiago99`.

## Ajustar el plan

Las 26 semanas están en `data/plan.json`. Las distancias van en metros. Cambia las sesiones en una rama y abre un PR: las pruebas avisan si se pierde la progresión o una semana de descarga.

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
