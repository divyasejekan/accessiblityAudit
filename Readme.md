# Accessibility Audit Tool

A **Node.js-based** tool to perform automated accessibility audits on websites. It fetches URLs from a sitemap, organizes them into logical groups, and audits them using the **axe-core** dev tool.

---

## 🔧 Installation

```bash
git clone <repository-url>
cd <project-folder-name>
npm install
```

---

## ⚙️ Configuration

Edit the `config.js` file to customize the tool according to your requirements.

---

## 📋 Workflow Overview

### **Step 1: Fetch URLs from Sitemap**

This step pulls URLs from the sitemap and saves **valid** and **invalid** URLs separately.

```bash
node sitemapReader.js
```

📁 **Output:**

* `urls/valid_urls.json`
* `urls/invalid_urls.json`

---

### **Step 2: Group the URLs**

Groups URLs into logical categories based on their path or structure.

✅ Ensure the path to `valid_urls.json` is correct in your configuration.

```bash
node groupUrls.js
```

⚠️ **Important:** Grouping will not work properly if the configuration is incorrect.

---

### **Step 3: Run the Accessibility Audit**

You can audit **all grouped URLs** or **specific groups**.

#### ▶️ Audit All Groups

```bash
node audit-group.js
```

#### 🎯 Audit Specific Groups

**Loose Match (default):**

```bash
node audit-group.js --groups=digital
```

Matches any group containing the word (e.g., `es/digital-library`, `en/digital-content`, etc.)

**Strict Match (exact path):**

```bash
node audit-group.js --groups=es/digital-library --strict=true
```
