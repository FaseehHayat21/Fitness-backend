
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors')
const app = express()

const bodyParser = require('body-parser');
app.use(cors())
app.use(express.json())
app.use(bodyParser.json());

app.use('/uploads', express.static('uploads'))
mongoose.connect('mongodb://localhost:27017/').then(
    app.listen(1000, ()=>{
        console.log("LapShop is Running")
    })
).catch(()=>{
    console.log("Datavase Error")
})
app.use('/api/auth', require('./Routes/auth'))
app.use('/api/admin', require('./Routes/adminRoutes'))
