export interface StandardServiceCategory {
  name: string;
  slug: string;
  description: string;
}

/**
 * The only service categories LeadScope ships with. The list is fixed on
 * purpose: these are the services the business offers, not user content.
 */
export const STANDARD_SERVICE_CATEGORIES: StandardServiceCategory[] = [
  {
    name: 'Website Development',
    slug: 'website-development',
    description: 'Build or rebuild a business website, including hosting and maintenance.',
  },
  {
    name: 'UI/UX Design',
    slug: 'ui-ux-design',
    description: 'Design or improve the user experience and visual interface of a digital product.',
  },
  {
    name: 'Software Development',
    slug: 'software-development',
    description: 'Build custom software, internal tools or integrations for business operations.',
  },
  {
    name: 'AI Solutions',
    slug: 'ai-solutions',
    description: 'Apply AI tools, automation or data workflows to a business process.',
  },
];
