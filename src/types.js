// JSDoc typedefs only.
/**
 * @typedef {Object} SiteConfig
 * @property {string} name
 * @property {string} tagline
 * @property {{email:string, phone:string, whatsapp:string, address:string}} contact
 * @property {{primary:string, accent:string, neutral:string, danger:string, success:string, radius:string,
 *   fontStack:string, darkMode:{default:'light'|'dark'|'system'}, light:Object<string,string>, dark:Object<string,string>}} brand
 * @property {{enquiries:boolean, files:boolean, payments:{mpesa:boolean}, notifications:{inApp:boolean, email:boolean}}} features
 */
/**
 * @typedef {Object} Module
 * @property {string} key
 * @property {string} table
 * @property {string} label
 * @property {string} permission
 * @property {{name:string, type:string, required?:boolean}[]} fields
 * @property {string[]} list
 */
/** @typedef {{id:string, mode:'direct'|'approval', rule:'all'|'percent'|'count', threshold:number, table_name:string, action:string}} Policy */
/** @typedef {{id:string, status:string, items:Object[], needed:number, eligible:string[]}} ChangeRequest */
/** @typedef {{id:number, table_name:string, row_id:string, action:string, old_data:Object, new_data:Object}} AuditEntry */
export {}
