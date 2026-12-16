/** @type {import('../types').Module[]} */
export const modules = [
  {
    key: 'members',
    table: 'members',
    label: 'Members',
    permission: 'members.read',
    fields: [
      { name: 'full_name', type: 'text', required: true },
      { name: 'phone', type: 'phone' },
      { name: 'joined_on', type: 'date' },
    ],
    list: ['full_name', 'phone', 'joined_on'],
  },
]
