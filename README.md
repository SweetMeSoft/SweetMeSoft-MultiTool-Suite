# SweetMeSoft MultiTool Suite

Este proyecto es una suite de herramientas web construida con [Angular CLI](https://github.com/angular/angular-cli) versión 20.0.4, diseñada para simplificar tareas comunes de manipulación de datos y archivos.

## Herramientas Disponibles

La suite actualmente incluye las siguientes herramientas:

1.  **Conversor de Excel a SQL**
2.  **Divisor de Archivos Excel**
3.  **Conversor de JSON a Excel**

---

### 1. Conversor de Excel a SQL

Esta herramienta permite convertir rápidamente los datos de una hoja de cálculo de Excel en sentencias `INSERT` de SQL.

#### ¿Cómo funciona?

1.  **Carga tu archivo**: Arrastra y suelta un archivo Excel (`.xlsx` o `.xls`) o selecciónalo desde tu equipo.
2.  **Configura la conversión**:
    *   Selecciona la **hoja de Excel** que contiene los datos.
    *   Define el **nombre de la tabla** de destino.
    *   Ajusta el **tamaño del lote** para agrupar las sentencias `INSERT`.
    *   Elige cómo tratar las **celdas vacías**: como `NULL` o como una cadena vacía (`''`).
3.  **Genera el SQL**: Haz clic en "Generar SQL" para obtener el script.
4.  **Utiliza el resultado**:
    *   Se genera una sentencia `CREATE TABLE` comentada como referencia.
    *   Puedes copiar el script completo al portapapeles o descargarlo como un archivo `.sql`.

### 2. Divisor de Archivos Excel

Ideal para manejar archivos Excel grandes, esta herramienta divide una hoja de cálculo en varios archivos más pequeños según el número de filas que especifiques.

#### ¿Cómo funciona?

1.  **Sube tu archivo Excel**: Selecciona el archivo que deseas dividir.
2.  **Define el tamaño**: Indica el número máximo de **filas por archivo**.
3.  **Divide y descarga**: La herramienta genera un archivo `.zip` que contiene todos los archivos Excel divididos, manteniendo los encabezados en cada uno.

### 3. Conversor de JSON a Excel

Transforma datos en formato JSON a una hoja de cálculo de Excel.

#### ¿Cómo funciona?

1.  **Proporciona el JSON**: Puedes subir un archivo `.json` o pegar el contenido directamente en el área de texto.
2.  **Descarga el Excel**: La herramienta procesa el JSON (que debe ser un array de objetos) y te permite descargar el resultado como un archivo `.xlsx`.

---

## Servidor de Desarrollo

Para iniciar un servidor de desarrollo local, ejecuta:

```bash
npm start
```

Una vez que el servidor esté en funcionamiento, abre tu navegador y navega a `http://localhost:4200/`. La aplicación se recargará automáticamente cada vez que modifiques alguno de los archivos de origen.

## Construcción (Build)

Para compilar el proyecto para producción, ejecuta:

```bash
ng build
```

Esto compilará tu proyecto y almacenará los artefactos de construcción en el directorio `dist/`.

## Ejecución de Pruebas Unitarias

Para ejecutar las pruebas unitarias con [Karma](https://karma-runner.github.io), utiliza el siguiente comando:

```bash
ng test
```

---

## Arquitectura del Proyecto

El proyecto sigue una arquitectura modular y basada en componentes, estándar en aplicaciones Angular. La estructura principal se organiza de la siguiente manera:

-   **`src/app/pages`**: Contiene los componentes principales de cada herramienta (página). Cada componente aquí encapsula la lógica y la vista de una herramienta específica de la suite.
-   **`src/app/components`**: Almacena componentes reutilizables que se usan en varias partes de la aplicación, como el encabezado (`header`) y el pie de página (`footer`).
-   **`src/app/services`**: Centraliza la lógica de negocio y el acceso a datos. El `FileService` es un buen ejemplo, ya que maneja toda la lógica de manipulación de archivos (Excel, JSON) para las distintas herramientas, promoviendo la reutilización de código.
-   **`src/app/app.routes.ts`**: Define las rutas de la aplicación, mapeando las URLs a los componentes de página correspondientes.

### Diagrama de Flujo

```mermaid
graph TD
    subgraph "Navegador del Usuario"
        A[Usuario]
    end

    subgraph "Aplicación Angular"
        B(App Component)
        C[Routing]
        
        subgraph "Páginas (Herramientas)"
            D[Excel a SQL]
            E[Divisor de Excel]
            F[JSON a Excel]
        end

        subgraph "Componentes Reutilizables"
            G[Header]
            H[Footer]
        end

        subgraph "Servicios (Lógica)"
            I[FileService]
        end
        
        subgraph "Librerías Externas"
            J[XLSX SheetJS]
            K[FileSaver.js]
            L[JSZip]
        end
    end

    A --> B
    B --> C
    B --> G
    B --> H
    
    C --> D
    C --> E
    C --> F
    
    D --> I
    E --> I
    F --> I
    
    I --> J
    I --> K
    I --> L
```
