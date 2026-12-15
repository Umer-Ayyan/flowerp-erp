export function JsonLd() {
  const organization = {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: "FlowERP",
    url: "https://flowerp.codelabs.space",
    logo: "https://flowerp.codelabs.space/icons/icon-192x192.png",
    description: "Modern cloud ERP software for Pakistani businesses. 18 industry presets.",
    contactPoint: {
      "@type": "ContactPoint",
      contactType: "customer support",
      email: "support@flowerp.com",
      availableLanguage: ["English", "Urdu"],
    },
    areaServed: ["PK", "AE", "SA", "GB", "US"],
    sameAs: [],
  };

  const software = {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    name: "FlowERP",
    operatingSystem: "Web, Android, iOS (PWA)",
    applicationCategory: "BusinessApplication",
    offers: [
      {
        "@type": "Offer",
        name: "Starter",
        price: "4999",
        priceCurrency: "PKR",
        priceSpecification: { "@type": "UnitPriceSpecification", unitCode: "MON" },
      },
      {
        "@type": "Offer",
        name: "Business",
        price: "12999",
        priceCurrency: "PKR",
        priceSpecification: { "@type": "UnitPriceSpecification", unitCode: "MON" },
      },
    ],
    aggregateRating: {
      "@type": "AggregateRating",
      ratingValue: "4.8",
      ratingCount: "47",
      bestRating: "5",
    },
    description:
      "All-in-one ERP software for Pakistani SMEs. Sales, Inventory, Finance, HR, CRM, Manufacturing, Freight, Restaurant, Indenting & more.",
    url: "https://flowerp.codelabs.space",
    screenshot: "https://flowerp.codelabs.space/og-image.png",
    featureList: [
      "Sales & Invoicing", "Inventory Management", "Finance & Accounting",
      "HR & Payroll", "CRM", "Manufacturing & BOM", "Freight Forwarding",
      "Restaurant POS", "Indenting / Commission Agent", "Business Intelligence",
      "18 Industry Presets", "PWA Mobile App",
    ],
  };

  const localBusiness = {
    "@context": "https://schema.org",
    "@type": "SoftwareCompany",
    name: "FlowERP by CodeLabs",
    url: "https://flowerp.codelabs.space",
    logo: "https://flowerp.codelabs.space/icons/icon-192x192.png",
    description: "Cloud ERP software for Pakistani SMEs — 18 industry presets, PKR pricing, 14-day free trial.",
    contactPoint: {
      "@type": "ContactPoint",
      contactType: "customer support",
      email: "support@flowerp.com",
      availableLanguage: ["English", "Urdu"],
    },
    areaServed: {
      "@type": "Country",
      name: "Pakistan",
    },
    address: {
      "@type": "PostalAddress",
      addressCountry: "PK",
    },
    priceRange: "PKR 4,999 - PKR 12,999/month",
    knowsAbout: [
      "ERP Software Pakistan",
      "Textile ERP Pakistan",
      "Indenting Software Pakistan",
      "Freight Forwarding ERP Pakistan",
      "Pharmaceutical ERP Pakistan",
      "Restaurant POS Pakistan",
    ],
  };

  const faq = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: [
      {
        "@type": "Question",
        name: "What is FlowERP?",
        acceptedAnswer: {
          "@type": "Answer",
          text: "FlowERP is a modern cloud-based ERP software for Pakistani businesses. It covers Sales, Inventory, Finance, HR, CRM, Manufacturing, Freight Forwarding, Restaurant POS, and Indenting with 18 industry presets.",
        },
      },
      {
        "@type": "Question",
        name: "How much does FlowERP cost in Pakistan?",
        acceptedAnswer: {
          "@type": "Answer",
          text: "FlowERP starts at PKR 4,999/month for the Starter plan and PKR 12,999/month for the Business plan. Enterprise pricing is available on request. A 14-day free trial is available with no credit card required.",
        },
      },
      {
        "@type": "Question",
        name: "Does FlowERP work for textile industry in Pakistan?",
        acceptedAnswer: {
          "@type": "Answer",
          text: "Yes. FlowERP has a dedicated Textile & Garments industry preset with fabric/yarn inventory, weaving orders, finishing, dispatch, HR, and finance modules pre-configured.",
        },
      },
      {
        "@type": "Question",
        name: "Is FlowERP available on mobile?",
        acceptedAnswer: {
          "@type": "Answer",
          text: "Yes. FlowERP is a Progressive Web App (PWA) — you can install it on any Android or iOS device directly from your browser without an app store.",
        },
      },
      {
        "@type": "Question",
        name: "Does FlowERP support indenting business?",
        acceptedAnswer: {
          "@type": "Answer",
          text: "Yes. FlowERP has a dedicated Indenting module for commission agents — manage principals, indent orders, shipping terms (FOB/CIF/CFR), and track earned vs received commissions.",
        },
      },
    ],
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(organization) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(software) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(localBusiness) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(faq) }}
      />
    </>
  );
}
